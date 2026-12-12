function isOneTypo(query, word) {
  if (Math.abs(query.length - word.length) > 1) return false;

  let index = 0;
  const sharedLength = Math.min(query.length, word.length);
  while (index < sharedLength && query[index] === word[index]) {
    index++;
  }

  if (query.length !== word.length) {
    const shorter = query.length < word.length ? query : word;
    const longer = query.length < word.length ? word : query;
    return shorter.slice(index) === longer.slice(index + 1);
  }

  if (index === sharedLength) return false;
  if (query.slice(index + 1) === word.slice(index + 1)) return true;

  return index + 1 < sharedLength &&
    query[index] === word[index + 1] &&
    query[index + 1] === word[index] &&
    query.slice(index + 2) === word.slice(index + 2);
}

export function correct(query, names) {
  let suggestion = null;

  for (const name of names) {
    for (const word of name.split(" ")) {
      if (word === query) return null;
      if (!isOneTypo(query, word)) continue;
      if (suggestion !== null && suggestion !== name) return null;
      suggestion = name;
    }
  }

  return suggestion;
}
