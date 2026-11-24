import { t } from '../i18n';
import type { StageId } from '../lib/stages';

/**
 * Konuş as a city: one district per stage, each scene a place on the district's map. Positions are percentages of
 * the map art (1170 × 2532, see docs/konus_harita_gorselleri.md), so the pins land on the drawn buildings. `art` is
 * the drawn map (assets/images/map); without one the screen draws a simple placeholder city at the same positions.
 * Each position is the top of the place's building, so the pin stands on its roof.
 */
export type MapPlace = { sceneId: string; x: number; y: number; label: () => string; emoji: string };
export type MapDistrict = { id: string; stage: StageId; title: () => string; art?: number; places: MapPlace[] };

export const MAP_ART_W = 1170;
export const MAP_ART_H = 2532;

export const DISTRICTS: MapDistrict[] = [
  {
    id: 'merkez',
    stage: 'baslangic',
    title: () => t("Merkez"),
    art: require('../../assets/images/map/map_merkez.webp'),
    places: [
      { sceneId: 'cafe-meetup', x: 19, y: 24, label: () => t("Kafe"), emoji: '☕' },
      { sceneId: 'neighbor-meetup', x: 74, y: 21, label: () => t("Komşu"), emoji: '🏠' },
      { sceneId: 'street-directions', x: 45, y: 41, label: () => t("Kavşak"), emoji: '🚇' },
      { sceneId: 'supermarket-checkout', x: 79, y: 39, label: () => t("Market"), emoji: '🛒' },
      { sceneId: 'fastfood-burger', x: 19, y: 46, label: () => t("Burgerci"), emoji: '🍔' },
      { sceneId: 'hotel-checkin', x: 63, y: 49, label: () => t("Otel"), emoji: '🏨' },
      { sceneId: 'train-ticket', x: 23, y: 60, label: () => t("İstasyon"), emoji: '🚆' },
      { sceneId: 'airport-travel', x: 79, y: 66, label: () => t("Terminal"), emoji: '✈️' },
    ],
  },
  {
    id: 'liman',
    stage: 'orta',
    title: () => t("Liman"),
    art: require('../../assets/images/map/map_liman.webp'),
    places: [
      { sceneId: 'restaurant-dinner', x: 26, y: 21, label: () => t("Restoran"), emoji: '🍝' },
      { sceneId: 'taxi-ride', x: 62, y: 20, label: () => t("Taksi"), emoji: '🚕' },
      { sceneId: 'clothing-boutique', x: 82, y: 27, label: () => t("Butik"), emoji: '👗' },
      { sceneId: 'fitness-gym', x: 28, y: 39, label: () => t("Spor salonu"), emoji: '🏋️' },
      { sceneId: 'doctor-visit', x: 76, y: 41, label: () => t("Klinik"), emoji: '🩺' },
      { sceneId: 'colleague-break', x: 48, y: 49, label: () => t("Ofis"), emoji: '💼' },
      { sceneId: 'car-rental', x: 19, y: 60, label: () => t("Kiralama"), emoji: '🚗' },
      { sceneId: 'istanbul-tour', x: 81, y: 58, label: () => t("Acente"), emoji: '🧳' },
    ],
  },
  {
    id: 'universite',
    stage: 'ileri',
    title: () => t("Üniversite"),
    art: require('../../assets/images/map/map_universite.webp'),
    places: [
      { sceneId: 'flea-market', x: 23, y: 27, label: () => t("Bit pazarı"), emoji: '🧺' },
      { sceneId: 'rooftop-social', x: 76, y: 24, label: () => t("Teras"), emoji: '🌇' },
      { sceneId: 'local-sim-card', x: 45, y: 41, label: () => t("Telefoncu"), emoji: '📱' },
      { sceneId: 'apartment-viewing', x: 22, y: 51, label: () => t("Daire"), emoji: '🔑' },
      { sceneId: 'job-interview', x: 74, y: 46, label: () => t("İş kulesi"), emoji: '🏢' },
    ],
  },
];
