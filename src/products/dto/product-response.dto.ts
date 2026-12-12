import { Exclude, Expose } from 'class-transformer';
export class ProductResponseDto {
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
}