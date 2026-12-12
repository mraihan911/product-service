import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductResponseDto } from './dto/product-response.dto.js';
import { plainToInstance } from 'class-transformer';
export interface Product {
  id: number;
  name: string;
  slug: string;
  price: number;
  stock: number;
  description?: string;
  createdAt: Date;
}
@Injectable()
export class ProductsService {
  private products: Product[] = [
    {
      id: 1,
      name: 'Laptop',
      slug: 'laptop',
      price: 15000000,
      stock: 10,
      description: 'Laptop gaming',
      createdAt: new Date(),
    },
  ];
  private nextId = 2;
  async findAll(): Promise<ProductResponseDto[]> {
    return this.products.map(p =>
      plainToInstance(ProductResponseDto, p, { excludeExtraneousValues: true })
    );
  }
  async findOne(id: number): Promise<ProductResponseDto> {
    const product = this.products.find(p => p.id === id);
    if (!product) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
  }
  async create(createProductDto: CreateProductDto): Promise<ProductResponseDto> {
    const product: Product = {
      id: this.nextId++,
      ...createProductDto,
      createdAt: new Date(),
    };
    this.products.push(product);
    return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
  }
  async update(id: number, updateProductDto: UpdateProductDto): Promise<ProductResponseDto> {
    const index = this.products.findIndex(p => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    this.products[index] = { ...this.products[index], ...updateProductDto };
    return plainToInstance(ProductResponseDto, this.products[index], {
      excludeExtraneousValues: true
    });
  }
  async remove(id: number): Promise<void> {
    const index = this.products.findIndex(p => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    this.products.splice(index, 1);
  }
}