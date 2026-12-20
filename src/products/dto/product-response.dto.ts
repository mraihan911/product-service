import { Expose } from 'class-transformer';
import type { UserData } from '../../user-client/user-client.service';

export class ProductResponseDto {
  @Expose()
  readonly id: number;

  @Expose()
  readonly name: string;

  @Expose()
  readonly slug: string;

  @Expose()
  readonly price: number;

  @Expose()
  readonly stock: number;

  @Expose()
  readonly description?: string;

  @Expose()
  readonly createdBy: number;

  @Expose()
  readonly createdAt: Date;

  /** Detail pembuat produk, diambil dari User Service (diisi oleh ProductsService). */
  creator?: UserData | null;

  /** Asal data creator: langsung dari User Service, cache (fallback), atau tidak ditemukan. */
  creatorSource?: 'user-service' | 'cache' | 'not-found';
}
