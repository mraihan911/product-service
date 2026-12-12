import { IsString, IsNotEmpty, IsNumber, IsPositive, Min, IsOptional } from 'class-validator';
export class CreateProductDto {
    @IsString()
    @IsNotEmpty()
    readonly name: string;
    @IsString()
    @IsNotEmpty()
    readonly slug: string;
    @IsNumber()
    @IsPositive()
    readonly price: number;
    @IsNumber()
    @Min(0)
    readonly stock: number;
    @IsOptional()
    @IsString()
    readonly description?: string;
}