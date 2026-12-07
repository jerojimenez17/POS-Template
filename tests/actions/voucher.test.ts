import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getVoucherNumberAction } from '@/actions/voucher';
import { auth } from '../../auth';
import { db } from '@/lib/db';
import { UserRole } from '@prisma/client';

// Mock dependencies
vi.mock('@/lib/db', () => ({
  db: {
    business: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('../../auth', () => ({
  auth: vi.fn(),
}));

const authMock = auth as unknown as {
  mockResolvedValue: (value: unknown) => void;
};

global.fetch = vi.fn();

describe('getVoucherNumberAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INTERNAL_AFIP_API_KEY = "test-key";
  });

  it('debe devolver error si el usuario no tiene sesion', async () => {
    authMock.mockResolvedValue(null);
    const result = await getVoucherNumberAction(1, 11);
    expect(result.error).toBe('No autorizado');
  });

  it('debe devolver el proximo comprobante correctamente', async () => {
    authMock.mockResolvedValue({
      user: { id: '1', role: UserRole.ADMIN, businessId: 'b1' },
      expires: '1',
    });

    vi.mocked(global.fetch).mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { lastVoucher: 150 } }), { status: 200 }),
    );

    vi.mocked(db.business.findUnique).mockResolvedValue({
      cuit: '20123456789',
      cert: 'cert',
      key: 'key',
    } as never);

    const result = await getVoucherNumberAction(1, 11);

    expect(result.success).toBe(150);
    expect(result.error).toBeUndefined();
    expect(global.fetch).toHaveBeenCalled();
  });

  it('debe manejar errores de la cloud function', async () => {
    authMock.mockResolvedValue({
      user: { id: '1', role: UserRole.ADMIN, businessId: 'b1' },
      expires: '1',
    });

    vi.mocked(global.fetch).mockResolvedValue(
      new Response(null, { status: 500, statusText: 'Internal Server Error' }),
    );

    vi.mocked(db.business.findUnique).mockResolvedValue({
      cuit: '20123456789',
      cert: 'cert',
      key: 'key',
    } as never);

    const result = await getVoucherNumberAction(1, 11);

    expect(result.error).toBe('Error al obtener comprobante');
    expect(result.success).toBeUndefined();
  });
});
