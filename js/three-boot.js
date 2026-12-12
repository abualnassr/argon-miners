// js/three-boot.js — ESM bootstrap exposing Three.js r170 globally for Argon Miners 2.0
import * as THREE from '../vendor/three.module.min.js';

window.THREE = THREE;
window.__ARGON_THREE_READY__ = true;
window.dispatchEvent(new CustomEvent('argon-three-ready'));
