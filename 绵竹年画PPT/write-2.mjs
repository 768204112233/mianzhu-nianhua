export default async ({ slidep, fs }) => {
  const deck = await slidep.open('绵竹年画网站演示.pptx');
  const names = ['05.slide', '06.slide', '07.slide', '08.slide'];
  for (const name of names) {
    const { pageIndex, slideCount } = await deck.page.append({ dslFile: 'slides/' + name });
    console.log(JSON.stringify({ source: name, pageIndex, slideCount }));
  }
  return { written: names.length };
};
