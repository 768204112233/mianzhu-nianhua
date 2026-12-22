export default async ({ slidep, fs }) => {
  const deck = await slidep.open('绵竹年画网站演示.pptx');
  const names = ['09.slide', '10.slide', '11.slide', '12.slide'];
  for (const name of names) {
    const { pageIndex, slideCount } = await deck.page.append({ dslFile: 'slides/' + name });
    console.log(JSON.stringify({ source: name, pageIndex, slideCount }));
  }
  return { written: names.length };
};
