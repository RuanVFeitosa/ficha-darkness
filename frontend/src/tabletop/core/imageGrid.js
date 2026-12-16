export function gridStyle(grid) {
  const { columns, rows, diamond, offsetX, offsetY } = grid;
  return { backgroundSize: 100 / columns + '% ' + 100 / rows + '%',
    backgroundPosition: `${offsetX / (columns - 1)}% ${offsetY / (rows - 1)}%`,
    ...(diamond ? { backgroundImage: 'linear-gradient(to top right,transparent calc(50% - .65px),#ffe5aa99 50%,transparent calc(50% + .65px)),linear-gradient(to bottom right,transparent calc(50% - .65px),#ffe5aa99 50%,transparent calc(50% + .65px))' } : {}) };
}

