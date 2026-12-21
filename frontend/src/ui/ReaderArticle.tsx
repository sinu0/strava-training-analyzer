import { Box, Typography } from '@mui/material';

export interface ReaderBlock {
  kind: 'HEADING' | 'PARAGRAPH' | 'QUOTE' | 'LIST_ITEM';
  text: string;
}

export interface ReaderArticleProps {
  title: string;
  siteName?: string;
  blocks: ReaderBlock[];
  /** Text size multiplier (1 = body size); read from the saddle at 1.3 and up. */
  scale?: number;
}

/** Consecutive list items share one list; every other block stands alone. Ids are positions: the article never reorders. */
function groups(blocks: ReaderBlock[]): Array<{ id: number; items: ReaderBlock[] }> {
  const out: Array<{ id: number; items: ReaderBlock[] }> = [];
  blocks.forEach((block) => {
    const last = out[out.length - 1];
    if (block.kind === 'LIST_ITEM' && last?.items[0]?.kind === 'LIST_ITEM') last.items.push(block);
    else out.push({ id: out.length, items: [block] });
  });
  return out;
}

/** Plain-text article for reading on the bike: one narrow column, large type, generous line height. */
export default function ReaderArticle({ title, siteName, blocks, scale = 1.3 }: ReaderArticleProps) {
  const size = (rem: number) => `${(rem * scale).toFixed(3)}rem`;
  return (
    <Box component="article" sx={{ maxWidth: '38em', mx: 'auto', px: 2, py: 2, fontSize: size(1), lineHeight: 1.6 }}>
      {siteName ? <Typography variant="overline" component="p" sx={{ color: 'text.secondary' }}>{siteName}</Typography> : null}
      <Typography variant="h2" component="h1" sx={{ fontSize: size(1.6), lineHeight: 1.25, mb: 2 }}>{title}</Typography>
      {groups(blocks).map(({ id, items }) => {
        const [first] = items;
        if (!first) return null;
        if (first.kind === 'LIST_ITEM') {
          return (
            <Box key={id} component="ul" sx={{ pl: 3, my: 2 }}>
              {items.map((item, n) => ({ item, key: `${id}.${n}` })).map(({ item, key }) => (
                <Typography key={key} component="li" sx={{ fontSize: 'inherit', mb: 0.75 }}>{item.text}</Typography>
              ))}
            </Box>
          );
        }
        if (first.kind === 'HEADING') return <Typography key={id} variant="h3" component="h2" sx={{ fontSize: size(1.25), mt: 3, mb: 1 }}>{first.text}</Typography>;
        if (first.kind === 'QUOTE') {
          return (
            <Typography key={id} component="blockquote" sx={{ fontSize: 'inherit', fontStyle: 'italic', borderLeft: 3, borderColor: 'divider', pl: 2, mx: 0, my: 2 }}>
              {first.text}
            </Typography>
          );
        }
        return <Typography key={id} component="p" sx={{ fontSize: 'inherit', lineHeight: 'inherit', mb: 2 }}>{first.text}</Typography>;
      })}
    </Box>
  );
}
