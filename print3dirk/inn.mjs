export const innErrorMessage = 'Сверьте номер с реквизитами. ИНН должен содержать 10 или 12 цифр и проходить проверку контрольных цифр.'

const companyWeights = [2, 4, 10, 3, 5, 9, 4, 6, 8]
const firstPersonalWeights = [7, ...companyWeights]
const lastPersonalWeights = [3, ...firstPersonalWeights]

function matchesDigit(digits, weights) {
  const sum = weights.reduce((total, weight, index) => total + digits[index] * weight, 0)
  return sum % 11 % 10 === digits[weights.length]
}

export function isValidInn(value) {
  if (typeof value !== 'string') return false
  const number = value.trim()
  if (!number) return true
  if (!/^(?:\d{10}|\d{12})$/.test(number) || /^0+$/.test(number)) return false
  const digits = Array.from(number, Number)
  return digits.length === 10
    ? matchesDigit(digits, companyWeights)
    : matchesDigit(digits, firstPersonalWeights) && matchesDigit(digits, lastPersonalWeights)
}
