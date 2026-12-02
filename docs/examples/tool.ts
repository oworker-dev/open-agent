import { defineTool } from "eve/tools";
import { z } from "zod";

// 部署源码 agent/tools/convert_temperature.ts，不是浏览器动态注册。
export default defineTool({
  description: "把摄氏温度转换为华氏温度。",
  inputSchema: z.object({ celsius: z.number() }),
  async execute({ celsius }) {
    return { fahrenheit: celsius * 9 / 5 + 32 };
  },
});
