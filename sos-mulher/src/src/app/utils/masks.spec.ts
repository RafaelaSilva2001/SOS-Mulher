import { describe, expect, it } from "vitest"
import { formatCpf, formatPhone, onlyDigits } from "./masks"

describe("mask utilities", () => {
  it("removes non-digit characters", () => {
    expect(onlyDigits("123.a45")).toBe("12345")
  })

  it("formats CPF values progressively", () => {
    expect(formatCpf("12345678900")).toBe("123.456.789-00")
  })

  it("formats mobile phone values", () => {
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321")
  })
})
