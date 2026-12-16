import { projectIso, unprojectIso } from './isometric';

test('projeção e clique inverso preservam os quatro cantos e a altura do piso', () => {
  for (const floor of [0, -2, 1.5]) {
    const view = { origin: [600, 455], scale: 65, floor };
    for (const x of [-5, 0.23, 5]) for (const z of [-3, 0, 3]) {
      const { u, v } = projectIso(view, { x, y: floor, z });
      const restored = unprojectIso(view, u, v);
      expect(restored.x).toBeCloseTo(x, 10);
      expect(restored.z).toBeCloseTo(z, 10);
      expect(restored.y).toBe(floor);
    }
  }
});

test('projeção inválida não produz um comando de movimento', () => {
  expect(() => unprojectIso({ scale: 0, floor: 0 }, 100, 200)).toThrow('invalid-projection');
});
