import { describePublication, parsePublicationDetails, publicationCatalog } from './publication-details';

const painting = {
  version: publicationCatalog.schemaVersion,
  artTypeId: 'painting',
  fields: {
    technique: [{ optionId: 'ebru' }],
    support: [{ optionId: 'as81', attributeId: 'as83' }],
  },
  dimensions: { width: 30, height: 20 },
  year: 2026,
  rentalOptIn: false,
};

describe('artwork publication details', () => {
  it('resolves stored selections in the requested language and omits unrelated fields', () => {
    expect(describePublication(null, 'ru')).toBeNull();
    expect(describePublication(painting, 'en')).toMatchObject({
      type: 'Painting',
      fields: [
        { key: 'technique', values: ['Ebru'] },
        { key: 'support', values: ['Canvas · Primed'] },
      ],
    });
    expect(describePublication({
      ...painting,
      artTypeId: 'sculpture',
      categoryId: 'small-scale-sculpture',
    }, 'zh')).toMatchObject({
      type: '雕塑',
      fields: [],
    });
  });

  it('accepts a legacy publication and keeps a canvas attribute independent of the format', () => {
    expect(parsePublicationDetails()).toBeNull();
    expect(parsePublicationDetails(JSON.stringify(painting))).toEqual(painting);
  });

  it('validates options, fields, categories and dimensions against the selected branch', () => {
    for (const invalid of [
      { ...painting, categoryId: 'mosaic' },
      { ...painting, artTypeId: 'sculpture' },
      { ...painting, fields: { material: [{ optionId: 'dc45' }] } },
      { ...painting, fields: { technique: [{ optionId: 'ebru' }, { optionId: 'ebru' }] } },
      { ...painting, fields: { support: [{ optionId: 'as81', formatId: 'ax100' }] } },
      { ...painting, fields: { support: [{ optionId: 'as81', attributeId: 'ax101' }] } },
      { ...painting, dimensions: { weight: 5 } },
    ]) {
      expect(() => parsePublicationDetails(JSON.stringify(invalid))).toThrow('Invalid artwork publication details');
    }
    expect(parsePublicationDetails(JSON.stringify({
      ...painting,
      artTypeId: 'sculpture',
      categoryId: 'small-scale-sculpture',
      fields: { technique: [{ optionId: 'small-scale-sculpture_repousse' }] },
      dimensions: { depth: 6, weight: 2 },
    }))?.dimensions).toEqual({ depth: 6, weight: 2 });
  });
});
