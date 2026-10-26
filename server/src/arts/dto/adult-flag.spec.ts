import { CreateArtDto } from './create-art.dto';
import { UpdateArtDTO } from './update-art.dto';
import { ValidationPipe } from '../../pipes/validation.pipe';

it('preserves true and false from multipart creation and JSON updates and rejects invalid flags', async () => {
  const pipe = new ValidationPipe();
  for (const [input, expected] of [
    ['true', true],
    ['false', false],
    [true, true],
    [false, false],
  ] as const) {
    const created = (await pipe.transform(
      {
        title: 'Artwork',
        description: '',
        author_id: 7,
        date_published: '2026-10-26',
        is_adult: input,
      },
      { type: 'body', metatype: CreateArtDto },
    )) as CreateArtDto;
    const updated = (await pipe.transform(
      { is_adult: input },
      { type: 'body', metatype: UpdateArtDTO },
    )) as UpdateArtDTO;
    expect(created.is_adult).toBe(expected);
    expect(updated.is_adult).toBe(expected);
  }
  for (const is_adult of ['yes', 1, 0, null])
    await expect(
      pipe.transform({ is_adult }, { type: 'body', metatype: UpdateArtDTO }),
    ).rejects.toThrow();
});
