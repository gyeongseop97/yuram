// Bangcheon area. Extracted from Overture Maps Foundation,
// Buildings 2026-12-16.0, buildings.pmtiles 14/{14044,14045}/6441, extent 4096.
// Database and this subset: ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/
// https://docs.overturemaps.org/attribution/#buildings
// Original geometries: Qian Shi et al., A First High-quality Vector Data of
// Buildings in East Asian Countries Based on a Comprehensive Large-scale
// Mapping Framework. Zenodo, 22 July 2023. https://doi.org/10.5281/zenodo.8174931
// CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
//
// Satellite-derived GERS footprints transformed into local metres as in
// daegu-geo.py. No surveyed heights. Use a 9 m default for these records.
// Original outlines only, excluding mapped lots, road widths, station access,
// spawn and facility buffers. These are estimates, not cadastral boundaries.
export const musicFootprints=[
  // Bangcheon Market and the music walk: 4 footprints
  ["54e79b22-6c4f-4299-89ed-88219e4ef914",[[900.77,843.74],[899.32,850.98],[892.05,849.53],[893.51,842.29]]],
  ["641392a7-aca9-43f7-845f-48641eeb6469",[[906.1,844.71],[915.79,846.64],[913.85,853.87],[904.65,851.46]]],
  ["eb8c26dc-ebc5-47ba-86ab-e4e7d23fc245",[[955.52,1025.13],[955.52,1018.37],[962.3,1018.37],[962.3,1025.13]]],
  ["4b63da31-51ad-441a-ab28-528afd0a2b67",[[945.83,1018.37],[951.64,1019.34],[950.67,1025.13],[944.86,1024.16]]],
].map(([id,ring])=>({id,h:9,points:ring.map(([x,z])=>({x,z}))}));
