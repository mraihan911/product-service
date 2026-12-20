import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { UserClientService } from '../user-client/user-client.service';
import { plainToInstance } from 'class-transformer';

export interface Product {
  id: number;
  name: string;
  slug: string;
  price: number;
  stock: number;
  description?: string;
  createdBy: number;
  createdAt: Date;
}

/** Ringkasan stok dan harga produk, dipakai Order Service. */
export interface ProductAvailability {
  id: number;
  name: string;
  price: number;
  stock: number;
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  private products: Product[] = [
    {
      id: 1,
      name: 'Laptop',
      slug: 'laptop',
      price: 15000000,
      stock: 10,
      description: 'Laptop gaming',
      createdBy: 1,
      createdAt: new Date(),
    },
  ];
  private nextId = 2;
  constructor(private readonly userClientService: UserClientService) { }

  /**
   * Mengubah Product menjadi response DTO. Jika includeCreator true,
   * detail user pembuat diambil dari User Service (dengan fallback cache).
   */
  private async toResponse(product: Product, includeCreator = true): Promise<ProductResponseDto> {
    const dto = plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    if (!includeCreator) {
      return dto;
    }
    const lookup = await this.userClientService.findUserById(product.createdBy);
    return Object.assign(dto, {
      creator: lookup ? lookup.user : null,
      creatorSource: lookup ? lookup.source : ('not-found' as const),
    });
  }

  private getProductOrThrow(id: number): Product {
    const product = this.products.find(p => p.id === id);
    if (!product) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    return product;
  }

  async findAll(): Promise<ProductResponseDto[]> {
    return Promise.all(this.products.map(p => this.toResponse(p)));
  }

  async findOne(id: number): Promise<ProductResponseDto> {
    return this.toResponse(this.getProductOrThrow(id));
  }

  async create(createProductDto: CreateProductDto): Promise<ProductResponseDto> {
    // Validasi user via User Service (404 -> 400, service down -> 503, timeout -> 504)
    const userExists = await this.userClientService.validateUserExists(
      createProductDto.createdBy,
    );
    if (!userExists) {
      throw new BadRequestException(
        `User dengan ID ${createProductDto.createdBy} tidak ditemukan`,
      );
    }
    const product: Product = {
      id: this.nextId++,
      ...createProductDto,
      createdAt: new Date(),
    };
    this.products.push(product);
    this.logger.log(`Produk #${product.id} "${product.name}" dibuat oleh user ${product.createdBy}`);
    return this.toResponse(product);
  }

  async update(id: number, updateProductDto: UpdateProductDto): Promise<ProductResponseDto> {
    const index = this.products.findIndex(p => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    this.products[index] = { ...this.products[index], ...updateProductDto };
    return this.toResponse(this.products[index]);
  }

  async remove(id: number): Promise<void> {
    const index = this.products.findIndex(p => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    this.products.splice(index, 1);
  }

  /** Endpoint internal untuk Order Service: stok dan harga tanpa memanggil User Service. */
  async getAvailability(id: number): Promise<ProductAvailability> {
    const { name, price, stock } = this.getProductOrThrow(id);
    return { id, name, price, stock };
  }

  /** Mengurangi stok produk (dipanggil Order Service saat order dibuat). */
  async reduceStock(id: number, quantity: number): Promise<ProductAvailability> {
    const product = this.getProductOrThrow(id);
    if (product.stock < quantity) {
      throw new BadRequestException(
        `Stok tidak cukup. Tersedia: ${product.stock}, diminta: ${quantity}`,
      );
    }
    product.stock -= quantity;
    this.logger.log(`Stok produk #${id} dikurangi ${quantity}, sisa ${product.stock}`);
    return { id, name: product.name, price: product.price, stock: product.stock };
  }
}
