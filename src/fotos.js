import { addProtocol } from 'maplibre-gl';

// Fotos aéreas de 2020 da Prefeitura de São Paulo (GeoSampa). Só cobrem a cidade.
const FONTE = 'https://raster.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wms?service=WMS&version=1.1.1&request=GetMap&layers=ORTO_RGB_2020&styles=&srs=EPSG:3857&transparent=true&format=image/vnd.jpeg-png8&width=384&height=384&bbox=';
const branco = (d, k) => d[k] > 253 && d[k + 1] > 253 && d[k + 2] > 253;

/** Na divisa, a foto vem com partes em branco. Elas viram transparentes para o satélite aparecer embaixo. */
export function furar(d) {
  let brancos = 0, vistos = 0;
  for (let k = 0; k < d.length; k += 4 * 97) { vistos++; if (d[k + 3] > 0 && branco(d, k)) brancos++; }
  if (brancos / vistos < 0.06) return false; // só telhado claro: deixa como está
  for (let k = 0; k < d.length; k += 4) if (branco(d, k)) d[k + 3] = 0;
  return true;
}

addProtocol('fotosp', async ({ url }, corte) => {
  const r = await fetch(FONTE + url.slice('fotosp://'.length), { signal: corte.signal });
  if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(`Foto: ${r.status}`);
  const dados = await r.arrayBuffer();
  const img = await createImageBitmap(new Blob([dados]));
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const p = x.getImageData(0, 0, c.width, c.height);
  if (!furar(p.data)) return { data: dados };
  x.putImageData(p, 0, 0);
  return { data: await createImageBitmap(c) };
});
