import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, validateManualPassword } from './password-policy';
import { generateTempPassword } from './generate-password';
import { isSyntheticEmail } from './synthetic-email';
import { parseCsv, toCsv } from './csv';

describe('validateManualPassword (clave asignada a mano por el admin)', () => {
  it('acepta una clave razonable', () => {
    expect(validateManualPassword('WildDogs2026')).toBeNull();
  });

  it(`exige al menos ${MIN_PASSWORD_LENGTH} caracteres`, () => {
    expect(validateManualPassword('Abc12345')).toMatch(/al menos 10 caracteres/);
  });

  it('exige letras y números', () => {
    expect(validateManualPassword('soloLetrasLargas')).toMatch(/una letra y un número/);
    expect(validateManualPassword('98765432109')).toMatch(/una letra y un número/);
  });

  it('bloquea las claves de la lista de comunes (por las reglas de largo/letra+número)', () => {
    // Hallazgo: todas las entradas de COMMON_WEAK_PASSWORDS ya fallan una
    // regla anterior (menos de 10 caracteres, o sin letra, o sin número),
    // así que el chequeo de "clave común" en sí nunca llega a ejecutarse.
    // Quedan bloqueadas igual; este test fija ese comportamiento.
    for (const weak of ['password1', 'PASSWORD1', '1234567890', '0000000000', 'contraseña', 'qwertyuiop', 'abcdefghij']) {
      expect(validateManualPassword(weak), weak).not.toBeNull();
    }
  });

  it('bloquea un mismo carácter repetido', () => {
    // Igual que arriba: un solo carácter repetido nunca tiene letra Y número,
    // así que lo frena esa regla antes que la de "repetido".
    expect(validateManualPassword('aaaaaaaaaa')).not.toBeNull();
    expect(validateManualPassword('7777777777')).not.toBeNull();
  });
});

describe('generateTempPassword', () => {
  it('genera 16 caracteres por defecto, del alfabeto sin caracteres confusos', () => {
    const pwd = generateTempPassword();
    expect(pwd).toHaveLength(16);
    // Sin 0/O, 1/l/I para que nadie los confunda al dictarla.
    expect(pwd).toMatch(/^[A-HJ-NP-Za-km-z2-9!@#$%^&*]+$/);
  });

  it('respeta un largo personalizado y no repite claves', () => {
    expect(generateTempPassword(24)).toHaveLength(24);
    const many = new Set(Array.from({ length: 200 }, () => generateTempPassword()));
    expect(many.size).toBe(200);
  });

  // Nota: ~1 de cada 10 claves generadas no trae ningún dígito (solo 8 de
  // los 63 caracteres del alfabeto son números), así que NO siempre cumplen
  // validateManualPassword. No es un problema: esa política es para claves
  // escritas a mano y nunca se aplica a las generadas, que son fuertes por
  // ser 16 caracteres al azar (~95 bits).
});

describe('isSyntheticEmail', () => {
  it('detecta el dominio de correos inventados en la carga masiva', () => {
    expect(isSyntheticEmail('1020304050@hockeyone-app.local')).toBe(true);
    expect(isSyntheticEmail('1020304050@HockeyOne-App.LOCAL')).toBe(true);
  });

  it('no marca correos reales', () => {
    expect(isSyntheticEmail('papa@gmail.com')).toBe(false);
    expect(isSyntheticEmail('hockeyone-app.local@gmail.com')).toBe(false);
  });
});

describe('parseCsv', () => {
  it('separa filas y columnas simples', () => {
    expect(parseCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('respeta comas, saltos de línea y comillas dentro de comillas (como exporta Excel)', () => {
    const text = 'nombre,nota\n"Pérez, Juan","dijo ""hola""\nen dos líneas"';
    expect(parseCsv(text)).toEqual([
      ['nombre', 'nota'],
      ['Pérez, Juan', 'dijo "hola"\nen dos líneas'],
    ]);
  });

  it('acepta saltos de línea de Windows y descarta filas vacías', () => {
    expect(parseCsv('a,b\r\n1,2\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('conserva celdas vacías intermedias y finales', () => {
    expect(parseCsv('a,,c,\n')).toEqual([['a', '', 'c', '']]);
  });
});

describe('toCsv', () => {
  it('escapa solo lo necesario y separa filas con CRLF', () => {
    expect(toCsv([['a', 'b,c', 'd"e'], ['x', 'línea\nnueva', '']])).toBe('a,"b,c","d""e"\r\nx,"línea\nnueva",');
  });

  it('ida y vuelta: parseCsv(toCsv(x)) devuelve lo mismo', () => {
    const rows = [
      ['cedula', 'nombre_completo'],
      ['1020', 'Pérez, "Juancho"'],
      ['3040', 'Ana\nMaría'],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});
