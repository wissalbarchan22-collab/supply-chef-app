
export function formatPrice(value: number, currency: string = 'MAD') {
  const formattedValue = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(value);

  if (currency === 'MAD') {
    return formattedValue.replace('MAD', 'DH');
  }

  return formattedValue;
}
