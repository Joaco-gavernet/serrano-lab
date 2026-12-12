function isOneTypo(query, word) {
  if (Math.abs(query.length - word.length) > 1) {
    return false;
  }

  if (query.length > word.length) {
    [query, word] = [word, query];
  }

  let index = 0;
  while (index < query.length && query[index] === word[index]) {
    index++;
  }

  if (query.length < word.length) {
    return query.slice(index) === word.slice(index + 1);
  }

  if (index === query.length) {
    return false;
  }

  return (
    query.slice(index + 1) === word.slice(index + 1) ||
    (index + 1 < query.length &&
      query[index] === word[index + 1] &&
      query[index + 1] === word[index] &&
      query.slice(index + 2) === word.slice(index + 2))
  );
}

export function correct(query, names) {
  let suggestion = null;

  for (const name of names) {
    for (const word of name.split(" ")) {
      if (word === query) {
        return null;
      }

      if (isOneTypo(query, word)) {
        if (suggestion !== null && suggestion !== name) {
          return null;
        }
        suggestion = name;
      }
    }
  }

  return suggestion;
}
