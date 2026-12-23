export const Header = () => {
  return (
    <header>
      <h1 className="text-[1.375rem] leading-snug font-semibold tracking-tight sm:text-[1.75rem]">
        我是一个 Engineer，
        <span className="inline-block">喜欢自己研究些有趣的玩意。</span>
      </h1>
      <p className="mt-5 leading-[1.8]">
        本职上是一个后端工程师，但很喜欢写前端，也喜欢把工具、产品和一些小想法做成可以真实运行的东西。
      </p>
      <p className="mt-3 leading-[1.8]">
        这个博客主要用来记录我写代码、折腾工具、学习技术栈，以及偶尔冒出来的产品想法。
      </p>
    </header>
  );
};
