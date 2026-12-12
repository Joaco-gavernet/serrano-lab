export function correct(query, names) {
  let suggestion = null;

  for (const name of names) {
    for (const word of name.split(" ")) {
      if (word === query) return null;
      if (!oneTypo(query, word)) continue;

      if (suggestion !== null && suggestion !== name) return null;
      suggestion = name;
    }
  }

  return suggestion;
}

function oneTypo(first, second) {
  const difference = first.length - second.length;
  if (Math.abs(difference) > 1) return false;
  if (difference < 0) return oneTypo(second, first);

  let index = 0;
  while (index < second.length && first[index] === second[index]) {
    index++;
  }

  if (difference === 1) {
    return first.slice(index + 1) === second.slice(index);
  }

  if (index === first.length) return false;
  if (first.slice(index + 1) === second.slice(index + 1)) return true;

  return index + 1 < first.length &&
    first[index] === second[index + 1] &&
    first[index + 1] === second[index] &&
    first.slice(index + 2) === second.slice(index + 2);
}
