// Valida las apps cliente (clients.json + API_KEY_HASH_<NOMBRE>) al importarse: falla en el synth.
import clientsFile from './clients.json' with { type: 'json' };
import './environment'; // carga .env.<environment> antes de leer API_KEY_HASH_*

// `expirationDate` ISO 8601 en el JSON; el backend recibe epoch millis.
export const clients = clientsFile.map(({ name, expirationDate: iso }) => {
  const expirationDate = Date.parse(iso);
  if (Number.isNaN(expirationDate)) {
    throw new Error(`Client '${name}' has an invalid expirationDate '${iso}'`);
  }

  const environmentVariable = `API_KEY_HASH_${name.toUpperCase()}`;
  const hash = process.env[environmentVariable];

  if (!hash || !/^sha256:[0-9a-f]{64}$/.test(hash)) {
    throw new Error(
      `${environmentVariable} must be sha256:<hex> (SHA-256 of the token) for '${name}', never the token itself`,
    );
  }

  if (expirationDate <= Date.now()) {
    console.warn(
      `[WARN] Client '${name}' expired on ${iso}; it stays deployed but the backend answers 401. Renew expirationDate or remove it.`,
    );
  }

  return { name, hash, expirationDate };
});
