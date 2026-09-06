// Dominio usado por scripts.import-deportistas.mjs (carga masiva original) y
// por cualquier alta que no tenga un correo real: cedula@hockeyone-app.local.
// Detectarlo permite avisarle al admin que esa persona no puede recibir un
// correo de verdad todavía, en vez de mandarle uno a una dirección inexistente.
const SYNTHETIC_EMAIL_DOMAIN = '@hockeyone-app.local';

export function isSyntheticEmail(email: string): boolean {
  return email.toLowerCase().endsWith(SYNTHETIC_EMAIL_DOMAIN);
}
