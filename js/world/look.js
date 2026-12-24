// Turns the colours in a world description into values the shaders can take.
import { Vector3 } from '../../vendor/three.module.js';
export const v3u = (c) => ({ value: new Vector3(...c) });
