import '@fontsource/poppins/600.css';
import '@fontsource/poppins/800.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/800.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/bebas-neue/400.css';
import {Brand, BRANDS} from '../shared/types';

export const fontOf = (b: Brand) => `'${b.font}', Poppins, sans-serif`;
/** Bebas Neue n'a qu'une graisse : on garde 400 pour elle. */
export const heavy = (b: Brand) => (b.font === 'Bebas Neue' ? 400 : 800);
export const brandOf = (b?: Brand) => b ?? BRANDS[0];
