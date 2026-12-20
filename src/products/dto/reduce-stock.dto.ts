import { IsInt, IsPositive } from 'class-validator';

/** Body untuk POST /products/:id/reduce-stock (dipakai Order Service). */
export class ReduceStockDto {
  @IsInt()
  @IsPositive()
  readonly quantity: number;
}
