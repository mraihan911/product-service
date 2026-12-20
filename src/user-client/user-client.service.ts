import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

export interface UserData {
  id: number;
  name: string;
  email: string;
  role: string;
}

/** Hasil pencarian user: dari User Service langsung, atau dari cache (fallback). */
export interface UserLookup {
  user: UserData;
  source: 'user-service' | 'cache';
}

export interface DependencyHealth {
  status: 'up' | 'down';
  responseTimeMs: number;
  error?: string;
}

/** Kode error jaringan yang layak dicoba ulang (service mati / koneksi gagal). */
const RETRYABLE_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN'];
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 300;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mengambil kode error Axios (kadang tersimpan di error.cause). */
function errorCode(error: unknown): string | undefined {
  const e = error as AxiosError & { cause?: { code?: string } };
  return e.code ?? e.cause?.code;
}

@Injectable()
export class UserClientService {
  private readonly logger = new Logger(UserClientService.name);

  /** Cache user terakhir yang berhasil diambil (dipakai sebagai fallback). */
  private readonly cache = new Map<number, UserData>();

  constructor(private readonly httpService: HttpService) { }

  private async getWithRetry(url: string): Promise<unknown> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const startedAt = Date.now();
      try {
        this.logger.log(`[REQUEST] GET ${url} (percobaan ${attempt}/${MAX_ATTEMPTS})`);
        const response = await firstValueFrom(this.httpService.get(url));
        this.logger.log(
          `[RESPONSE] GET ${url} -> ${response.status} (${Date.now() - startedAt} ms)`,
        );
        return response.data;
      } catch (error) {
        const axiosError = error as AxiosError;
        const code = errorCode(error);
        const outcome = axiosError.response?.status ?? code ?? 'UNKNOWN';
        this.logger.warn(`[ERROR] GET ${url} -> ${outcome} (${Date.now() - startedAt} ms)`);

        const retryable = !axiosError.response && !!code && RETRYABLE_CODES.includes(code);
        if (!retryable || attempt === MAX_ATTEMPTS) {
          throw error;
        }
        this.logger.warn(`Mencoba ulang dalam ${RETRY_DELAY_MS} ms...`);
        await sleep(RETRY_DELAY_MS);
      }
    }
    throw new Error('Tidak seharusnya sampai di sini');
  }

  /** Mengubah error Axios menjadi HttpException dengan status yang sesuai. */
  private toHttpException(error: unknown): HttpException {
    const axiosError = error as AxiosError;
    const code = errorCode(error);

    if (axiosError.response) {
      // User Service merespons, tetapi dengan error (mis. 500) -> 502 Bad Gateway
      return new HttpException(
        `User Service mengembalikan error ${axiosError.response.status}`,
        HttpStatus.BAD_GATEWAY,
      );
    }
    if (code && RETRYABLE_CODES.includes(code)) {
      return new HttpException('User Service sedang tidak tersedia', HttpStatus.SERVICE_UNAVAILABLE);
    }
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
      return new HttpException('User Service timeout', HttpStatus.GATEWAY_TIMEOUT);
    }
    return new HttpException('Gagal berkomunikasi dengan User Service', HttpStatus.BAD_GATEWAY);
  }

  /**
   * Mengambil user dari User Service.
   *  - 404            -> null (user tidak ditemukan)
   *  - service bermasalah -> pakai cache bila ada (fallback), jika tidak lempar 503/504/502
   */
  async findUserById(userId: number): Promise<UserLookup | null> {
    try {
      const body = (await this.getWithRetry(`/users/${userId}`)) as { data?: UserData } & UserData;
      // User Service membungkus response dengan TransformInterceptor -> data ada di body.data
      const user: UserData = body.data ?? body;
      this.cache.set(user.id, user);
      return { user, source: 'user-service' };
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === 404) {
        this.logger.warn(`User dengan ID ${userId} tidak ditemukan`);
        this.cache.delete(userId);
        return null;
      }

      const httpError = this.toHttpException(error);

      // FALLBACK: gunakan data cache jika User Service tidak tersedia
      const cached = this.cache.get(userId);
      if (cached) {
        this.logger.warn(
          `${httpError.message}. Memakai data CACHE untuk user ID ${userId} (fallback)`,
        );
        return { user: cached, source: 'cache' };
      }

      this.logger.error(`${httpError.message} (tanpa cache untuk user ID ${userId})`);
      throw httpError;
    }
  }

  async validateUserExists(userId: number): Promise<boolean> {
    const lookup = await this.findUserById(userId);
    return lookup !== null;
  }

  /** Health check koneksi ke User Service (GET / dengan timeout 2 detik). */
  async checkHealth(): Promise<DependencyHealth> {
    const startedAt = Date.now();
    try {
      await firstValueFrom(this.httpService.get('/', { timeout: 2000 }));
      return { status: 'up', responseTimeMs: Date.now() - startedAt };
    } catch (error) {
      return {
        status: 'down',
        responseTimeMs: Date.now() - startedAt,
        error: errorCode(error) ?? (error as Error).message,
      };
    }
  }
}
