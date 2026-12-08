import { describe, expect, it } from "vitest"
import { fitWithin, withExtension } from "./images"

describe("fitWithin", () => {
  it("não amplia imagens pequenas", () => {
    expect(fitWithin(1000, 800, 2560)).toEqual({ width: 1000, height: 800 })
  })
  it("limita o lado maior mantendo a proporção", () => {
    expect(fitWithin(5120, 2560, 2560)).toEqual({ width: 2560, height: 1280 })
    expect(fitWithin(3000, 4000, 2560)).toEqual({ width: 1920, height: 2560 })
  })
})

describe("withExtension", () => {
  it("troca a extensão", () => {
    expect(withExtension("foto.final.png", "jpg")).toBe("foto.final.jpg")
    expect(withExtension("semext", "jpg")).toBe("semext.jpg")
  })
})
