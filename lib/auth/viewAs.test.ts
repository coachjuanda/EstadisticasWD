import { describe, expect, it } from 'vitest';
import { safeViewAsBack, viewAsBase } from './viewAs';

const ID = '0b06f97d-6550-11ee-a638-ff5884c42634';

describe('safeViewAsBack', () => {
  it.each([viewAsBase(ID), `${viewAsBase(ID)}/evaluations`, `${viewAsBase(ID)}/surveys`])('acepta %s', (back) => {
    expect(safeViewAsBack(back)).toBe(back);
  });

  it.each([
    undefined,
    '',
    'https://otro-sitio.com',
    '//otro-sitio.com',
    '/dashboard/admin/users',
    `${viewAsBase(ID)}/../../users`,
    `${viewAsBase('no-es-un-id')}`,
  ])('rechaza %s', (back) => {
    expect(safeViewAsBack(back)).toBeNull();
  });
});
