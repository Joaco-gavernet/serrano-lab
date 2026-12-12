function isOneTypo(query, word) {
  if (query.length > word.length) {
    [query, word] = [word, query]
  }
  if (word.length - query.length > 1) return false

  let i = 0
  while (i < query.length && query[i] === word[i]) i++

  if (query.length < word.length) {
    return query.slice(i) === word.slice(i + 1)
  }
  if (i === query.length) return false
  if (query.slice(i + 1) === word.slice(i + 1)) return true

  return i + 1 < query.length &&
    query[i] === word[i + 1] &&
    query[i + 1] === word[i] &&
    query.slice(i + 2) === word.slice(i + 2)
}

export function correct(query, names) {
  let match = null

  for (const name of names) {
    for (const word of name.split(' ')) {
      if (word === query) return null
      if (!isOneTypo(query, word)) continue
      if (match !== null && match !== name) return null
      match = name
    }
  }

  return match
}
