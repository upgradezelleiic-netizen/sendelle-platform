export const COUNTRIES: Record<string, { name: string; cities: string[] }> = {
  NG: { name: 'Nigeria', cities: ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano'] },
  GB: { name: 'United Kingdom', cities: ['London', 'Manchester', 'Birmingham'] },
  US: { name: 'United States', cities: ['New York', 'Los Angeles', 'Houston'] },
  CA: { name: 'Canada', cities: ['Toronto', 'Vancouver'] },
  AE: { name: 'United Arab Emirates', cities: ['Dubai', 'Abu Dhabi'] },
};
export const METHOD_LABEL = { std: 'Standard', exp: 'Express', same: 'Same day' } as const;
