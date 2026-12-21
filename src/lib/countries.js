// Notion country names that differ from the names in the world map data (world-atlas).
// Used by the Notion reader (to warn about unknown names) and by the world map.
const MAP_ALIAS = { 'Türkiye': 'Turkey', 'United States': 'United States of America' };

/** The world-atlas name for a country as it is written in Notion. */
export const mapName = (country) => MAP_ALIAS[country] || country;
