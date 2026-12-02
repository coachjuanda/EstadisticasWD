import { describe, expect, it } from 'vitest';
import { parseCsv } from '@/lib/csv';
import { parseCsvRows, validateRows, type BulkRowInput } from './validation';

const row = (over: Partial<BulkRowInput> = {}): BulkRowInput => ({
  nombre_completo: 'Ana Pérez',
  cedula: '1001',
  email: 'ana@correo.com',
  rol: 'deportista',
  posicion: '',
  ...over,
});

const none = new Set<string>();

describe('carga masiva de usuarios: validateRows', () => {
  it('acepta una fila correcta y limpia espacios y mayúsculas del rol', () => {
    const [r] = validateRows([row({ nombre_completo: '  Ana Pérez ', cedula: ' 1001 ', rol: ' Deportista ' })], none, none);
    expect(r).toMatchObject({ valid: true, errors: [], nombre_completo: 'Ana Pérez', cedula: '1001', rol: 'deportista', index: 0 });
  });

  it('a un deportista sin posición le asigna jugador de campo; a otros roles no les guarda posición', () => {
    const [dep, coach] = validateRows([row(), row({ cedula: '1002', email: 'c@x.co', rol: 'coach', posicion: 'portero' })], none, none);
    expect(dep.posicion).toBe('jugador_de_campo');
    expect(coach.posicion).toBe('');
  });

  it('respeta portero como posición de deportista', () => {
    expect(validateRows([row({ posicion: 'Portero' })], none, none)[0].posicion).toBe('portero');
  });

  it('reporta todos los campos obligatorios que faltan a la vez', () => {
    const [r] = validateRows([row({ nombre_completo: '', cedula: '', email: '', rol: '' })], none, none);
    expect(r.valid).toBe(false);
    expect(r.errors).toEqual(['Falta el nombre completo.', 'Falta la cédula.', 'Falta el email.', 'Falta el rol.']);
  });

  it('rechaza rol, email y posición inválidos', () => {
    const [r] = validateRows([row({ rol: 'presidente', email: 'sin-arroba', posicion: 'delantero' })], none, none);
    expect(r.errors).toEqual([
      'Email con formato inválido.',
      'Rol inválido: "presidente".',
      'Posición inválida: "delantero" (debe ser jugador_de_campo o portero).',
    ]);
  });

  it('marca cédulas y emails repetidos dentro del mismo archivo (email sin importar mayúsculas)', () => {
    const rows = validateRows(
      [row(), row({ email: 'otra@correo.com' }), row({ cedula: '2002', email: 'ANA@correo.com' })],
      none,
      none
    );
    expect(rows[0].errors).toEqual(['Cédula duplicada en el archivo.', 'Email duplicado en el archivo.']);
    expect(rows[1].errors).toEqual(['Cédula duplicada en el archivo.']);
    expect(rows[2].errors).toEqual(['Email duplicado en el archivo.']);
  });

  it('marca cédulas y emails que ya existen en la base', () => {
    const [r] = validateRows([row({ email: 'Ana@Correo.com' })], new Set(['1001']), new Set(['ana@correo.com']));
    expect(r.errors).toEqual(['Ya existe un usuario con esta cédula.', 'Ya existe un usuario con este email.']);
  });
});

describe('carga masiva de usuarios: parseCsvRows', () => {
  it('lee columnas en cualquier orden y con encabezados en mayúsculas', () => {
    const csv = 'ROL,Cedula,email,nombre_completo\ncoach,3003,c@x.co,"Gómez, Luis"';
    expect(parseCsvRows(csv, parseCsv)).toEqual([
      { nombre_completo: 'Gómez, Luis', cedula: '3003', email: 'c@x.co', rol: 'coach', posicion: '' },
    ]);
  });

  it('lee la columna opcional de posición si viene', () => {
    const csv = 'nombre_completo,cedula,email,rol,posicion\nAna,1,a@x.co,deportista,portero';
    expect(parseCsvRows(csv, parseCsv)).toEqual([
      { nombre_completo: 'Ana', cedula: '1', email: 'a@x.co', rol: 'deportista', posicion: 'portero' },
    ]);
  });

  it('avisa qué columnas obligatorias faltan', () => {
    expect(parseCsvRows('nombre_completo,email\nAna,a@x.co', parseCsv)).toEqual({
      columnError: 'Faltan columnas obligatorias en el CSV: cedula, rol.',
    });
  });

  it('avisa si el archivo está vacío', () => {
    expect(parseCsvRows('', parseCsv)).toEqual({ columnError: 'El archivo está vacío.' });
  });

  it('una fila con celdas de menos queda con campos vacíos (y luego validateRows la marca)', () => {
    const rows = parseCsvRows('nombre_completo,cedula,email,rol\nAna,1001', parseCsv);
    expect(rows).toEqual([{ nombre_completo: 'Ana', cedula: '1001', email: '', rol: '', posicion: '' }]);
  });
});
