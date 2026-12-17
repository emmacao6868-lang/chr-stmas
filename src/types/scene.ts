export type TreePosition = 'left' | 'center' | 'right';
export type WeatherMode = 'auto' | 'snow' | 'rain' | 'sun' | 'rainbow';

export interface WeatherMix {
  snow: number;
  rain: number;
  sun: number;
}
