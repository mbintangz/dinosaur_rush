import type * as THREE from 'three';
import type { ObstacleKind } from '../logic/kinds';

/** Builder skin rintangan per jenis (ikut tema). */
export type Skins = Readonly<Record<ObstacleKind, () => THREE.Object3D>>;
