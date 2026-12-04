/**
 * The table canvas until the port (P2-T11): a three.js renderer at 640×360 that clears to the midnight felt.
 * It holds the stack's first layer (ARCHITECTURE §7.1) so modes and the dissolve can be wired now.
 */
import * as THREE from 'three';
import { GRID_H, GRID_W } from '../core/scaler.ts';
import { TABLE } from '../content/palettes.ts';

export interface TableView {
  readonly canvas: HTMLCanvasElement;
  render(): void;
}

export function createTablePlaceholder(parent: HTMLElement, before: Element | null): TableView {
  const canvas = document.createElement('canvas');
  canvas.id = 'table';
  parent.insertBefore(canvas, before);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(GRID_W, GRID_H, false);
  renderer.setClearColor(new THREE.Color(TABLE.ramps['felt']![1]!));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, GRID_W, GRID_H, 0, -1, 1);
  // A 1-px gilt hairline around the stage, so integer scaling is easy to judge.
  const gilt = new THREE.LineBasicMaterial({ color: '#c9a352' });
  const pts = [[0.5, 0.5], [GRID_W - 0.5, 0.5], [GRID_W - 0.5, GRID_H - 0.5], [0.5, GRID_H - 0.5], [0.5, 0.5]];
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), gilt));
  return { canvas, render: () => renderer.render(scene, camera) };
}
