import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  ProductSortBy,
  SortOrder,
} from './dto/query-products.dto.js';
import { ProductsService } from './products.service.js';

describe('ProductsService', () => {
  let service: ProductsService;
  let prismaMock: {
    product: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prismaMock = {
      product: {
        create: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(),
    };
    service = new ProductsService(prismaMock as unknown as PrismaService);
  });

  it('creates a product with Decimal price and defaults', async () => {
    const fakeProduct = { id: 'uuid-1', name: 'Mouse', sku: 'MS-01' };
    prismaMock.product.create.mockResolvedValue(fakeProduct);

    const result = await service.create({
      name: 'Mouse',
      sku: 'MS-01',
      price: 49.99,
    });

    expect(result).toEqual(fakeProduct);
    expect(prismaMock.product.create).toHaveBeenCalledWith({
      data: {
        name: 'Mouse',
        sku: 'MS-01',
        description: undefined,
        price: new Prisma.Decimal(49.99),
        stock: 0,
        isActive: true,
      },
    });
  });

  it('throws BadRequestException when minPrice > maxPrice', async () => {
    await expect(
      service.findAll({
        page: 1,
        limit: 10,
        minPrice: 100,
        maxPrice: 50,
        sortBy: ProductSortBy.CREATED_AT,
        sortOrder: SortOrder.DESC,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns paginated results with accurate metadata', async () => {
    const items = [{ id: '1' }, { id: '2' }];
    prismaMock.$transaction.mockResolvedValue([items, 25]);

    const result = await service.findAll({
      page: 2,
      limit: 10,
      sortBy: ProductSortBy.CREATED_AT,
      sortOrder: SortOrder.DESC,
    });

    expect(result.data).toEqual(items);
    expect(result.meta).toEqual({
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it('handles empty collection pagination metadata', async () => {
    prismaMock.$transaction.mockResolvedValue([[], 0]);

    const result = await service.findAll({
      page: 1,
      limit: 10,
      sortBy: ProductSortBy.CREATED_AT,
      sortOrder: SortOrder.DESC,
    });

    expect(result.meta).toEqual({
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('throws NotFoundException when product does not exist', async () => {
    prismaMock.product.findUnique.mockResolvedValue(null);

    await expect(
      service.findOne('11111111-1111-4111-8111-111111111111'),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException on empty update payload', async () => {
    await expect(
      service.update('11111111-1111-4111-8111-111111111111', {}),
    ).rejects.toThrow(BadRequestException);
  });
});
