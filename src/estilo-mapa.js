// Estilo do mapa. Dados do OpenStreetMap servidos pelo OpenFreeMap; relevo do Terrain Tiles (AWS).
const TOM = {
  claro: { chao: '#eef2f6', mato: '#cfe8d3', agua: '#b5d7f3', area: '#e6ebf1', predio: '#dde3ea', rua: '#ffffff', avenida: '#ffffff', rodovia: '#d5e0ef', borda: '#d3dbe5', trilho: '#b9c3cf', letra: '#46525f', letraAgua: '#3f78a8', sombra: '#5b7288', luz: '#ffffff' },
  escuro: { chao: '#131920', mato: '#182a22', agua: '#14304a', area: '#171e26', predio: '#1e2731', rua: '#2a3540', avenida: '#36434f', rodovia: '#43566b', borda: '#10151b', trilho: '#3c4854', letra: '#b7c3ce', letraAgua: '#7fb2d9', sombra: '#000000', luz: '#6f8aa3' },
  preto: { chao: '#000000', mato: '#07140d', agua: '#07192a', area: '#040608', predio: '#0c1116', rua: '#1a2129', avenida: '#252f39', rodovia: '#31404f', borda: '#000000', trilho: '#28313a', letra: '#a5b1bc', letraAgua: '#6796ba', sombra: '#000000', luz: '#4a6075' }
};
const FONTE = ['Noto Sans Regular'], FORTE = ['Noto Sans Bold'];
const VAZIO = { type: 'FeatureCollection', features: [] };
const por = (...z) => ['interpolate', ['exponential', 1.5], ['zoom'], ...z];
const NOME = ['coalesce', ['get', 'name:pt'], ['get', 'name']];

export function montar({ tom, tipo, relevo, cor, pontos, ruas, tresD }) {
  const t = TOM[tom], completo = tipo === 'completo';
  const ofm = (id, type, camada, resto) => ({ id, type, source: 'ofm', 'source-layer': camada, ...resto });
  const rua = (id, classes, largura, tinta, minzoom = 5) => ofm(id, 'line', 'transportation', {
    minzoom, filter: ['match', ['get', 'class'], classes, true, false],
    layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': tinta, 'line-width': largura }
  });
  const larga = f => por(9, 0.6 * f, 13, 2 * f, 16, 8 * f, 19, 34 * f);
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    light: { anchor: 'viewport', intensity: 0.25 },
    sources: {
      ofm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      altura: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Relevo: Mapzen' },
      reserva: { type: 'geojson', data: ruas ?? VAZIO },
      pontos: { type: 'geojson', data: pontos ?? VAZIO, attribution: 'Ônibus: SPTrans' },
      linhas: { type: 'geojson', data: VAZIO }, paradas: { type: 'geojson', data: VAZIO },
      onibus: { type: 'geojson', data: VAZIO }, escolhido: { type: 'geojson', data: VAZIO }
    },
    layers: [
      { id: 'chao', type: 'background', paint: { 'background-color': t.chao } },
      ofm('area', 'fill', 'landuse', { filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'school', 'hospital'], true, false], paint: { 'fill-color': t.area } }),
      ofm('mato', 'fill', 'landcover', { filter: ['match', ['get', 'class'], ['wood', 'grass', 'wetland', 'farmland'], true, false], paint: { 'fill-color': t.mato, 'fill-opacity': 0.8 } }),
      ofm('parque', 'fill', 'park', { paint: { 'fill-color': t.mato, 'fill-opacity': 0.7 } }),
      ...(relevo ? [{ id: 'relevo', type: 'hillshade', source: 'altura', paint: { 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': t.sombra, 'hillshade-highlight-color': t.luz, 'hillshade-accent-color': t.sombra } }] : []),
      ofm('agua', 'fill', 'water', { paint: { 'fill-color': t.agua } }),
      ofm('rio', 'line', 'waterway', { minzoom: 11, paint: { 'line-color': t.agua, 'line-width': por(11, 0.8, 18, 6) } }),
      { id: 'reserva', type: 'line', source: 'reserva', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': t.avenida, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 11, ['*', 0.8, ['get', 'f']], 16, ['*', 6, ['get', 'f']], 19, ['*', 22, ['get', 'f']]] } },
      ...(completo || tresD ? [tresD
        ? ofm('predio-3d', 'fill-extrusion', 'building', { minzoom: 15, paint: { 'fill-extrusion-color': t.predio, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.55 } })
        : ofm('predio', 'fill', 'building', { minzoom: 15, paint: { 'fill-color': t.predio } })] : []),
      rua('borda', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], larga(1.3), t.borda, 11),
      rua('viela', ['path', 'track', 'service'], larga(0.25), t.rua, 15),
      rua('rua', ['minor'], larga(0.55), t.rua, 12.5),
      rua('coletora', ['tertiary', 'secondary'], larga(0.85), t.avenida, 10),
      rua('avenida', ['primary', 'trunk'], larga(1.05), t.avenida),
      rua('rodovia', ['motorway'], larga(1.1), t.rodovia),
      rua('trilho', ['rail', 'transit'], por(10, 0.6, 18, 3), t.trilho, 10),
      ofm('nome-rua', 'symbol', 'transportation_name', { minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': NOME, 'text-font': FONTE, 'text-size': por(13, 10.5, 18, 15) }, paint: { 'text-color': t.letra, 'text-halo-color': t.chao, 'text-halo-width': 1.6 } }),
      ofm('nome-agua', 'symbol', 'water_name', { layout: { 'text-field': NOME, 'text-font': FONTE, 'text-size': 12 }, paint: { 'text-color': t.letraAgua, 'text-halo-color': t.chao, 'text-halo-width': 1 } }),
      ofm('nome-serra', 'symbol', 'mountain_peak', { minzoom: 10, layout: { 'text-field': ['concat', '▲ ', NOME], 'text-font': FONTE, 'text-size': 11.5 }, paint: { 'text-color': t.letra, 'text-halo-color': t.chao, 'text-halo-width': 1.5 } }),
      ofm('referencia', 'symbol', 'poi', {
        minzoom: completo ? 15 : 14,
        filter: completo ? ['<=', ['get', 'rank'], 25] : ['match', ['get', 'class'], ['hospital', 'railway', 'park', 'stadium', 'college', 'school', 'cemetery', 'town_hall'], ['<=', ['get', 'rank'], 12], false],
        layout: { 'text-field': NOME, 'text-font': FONTE, 'text-size': 11, 'text-max-width': 8 }, paint: { 'text-color': t.letra, 'text-opacity': 0.85, 'text-halo-color': t.chao, 'text-halo-width': 1.4 }
      }),
      { id: 'linha-fundo', type: 'line', source: 'linhas', filter: ['!=', ['get', 'tipo'], 'pe'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': tom === 'claro' ? '#fff' : '#0b0f14', 'line-width': por(10, 5, 15, 10, 18, 18) } },
      { id: 'linha', type: 'line', source: 'linhas', filter: ['!=', ['get', 'tipo'], 'pe'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'cor'], 'line-width': por(10, 3, 15, 6, 18, 12) } },
      { id: 'linha-pe', type: 'line', source: 'linhas', filter: ['==', ['get', 'tipo'], 'pe'], layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'cor'], 'line-width': por(12, 3, 18, 8), 'line-dasharray': [0.1, 1.8] } },
      { id: 'pontos', type: 'circle', source: 'pontos', minzoom: 12.5, paint: { 'circle-radius': por(12.5, 1.6, 15, 5, 18, 10), 'circle-color': cor.forte, 'circle-stroke-color': '#fff', 'circle-stroke-width': por(12.5, 0.4, 15, 2, 18, 3) } },
      { id: 'paradas', type: 'circle', source: 'paradas', paint: { 'circle-radius': por(11, 2, 15, 5, 18, 9), 'circle-color': '#fff', 'circle-stroke-color': ['get', 'cor'], 'circle-stroke-width': por(11, 1, 16, 3) } },
      { id: 'escolhido', type: 'circle', source: 'escolhido', paint: { 'circle-radius': 12, 'circle-color': cor.forte, 'circle-stroke-color': '#fff', 'circle-stroke-width': 4 } },
      ofm('lugar', 'symbol', 'place', { filter: ['match', ['get', 'class'], ['city', 'town', 'suburb', 'quarter', 'neighbourhood', 'village'], true, false], maxzoom: 15.5, layout: { 'text-field': NOME, 'text-font': FORTE, 'text-size': ['match', ['get', 'class'], 'city', 15, 'town', 14, 12], 'text-max-width': 8 }, paint: { 'text-color': t.letra, 'text-halo-color': t.chao, 'text-halo-width': 1.8 } }),
      { id: 'onibus', type: 'symbol', source: 'onibus', layout: { 'icon-image': ['get', 'img'], 'icon-size': por(11, 0.42, 15, 0.75, 18, 1.1), 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-opacity': ['get', 'forca'] } },
      { id: 'onibus-nome', type: 'symbol', source: 'onibus', layout: { 'text-field': ['get', 'nome'], 'text-font': FORTE, 'text-size': 12, 'text-offset': [0, 2.3], 'text-anchor': 'top', 'text-allow-overlap': true }, paint: { 'text-color': '#fff', 'text-halo-color': ['get', 'cor'], 'text-halo-width': 4 } }
    ]
  };
}
export const colecao = features => ({ type: 'FeatureCollection', features });
export const traco = (forma, properties) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: forma.map(([a, o]) => [o, a]) } });
export const bolinha = ([a, o], properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [o, a] } });
