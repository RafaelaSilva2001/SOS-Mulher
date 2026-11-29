import { describe, expect, it } from "vitest"
import { formatCep, formatCpf, formatMatricula, formatPhone, onlyDigits } from "./masks"

describe("mask utilities", () => {
  it("removes non-digit characters", () => {
    expect(onlyDigits("123.a45")).toBe("12345")
  })

  it("formats CEP values progressively and limits them to eight digits", () => {
    expect(formatCep("50010000")).toBe("50010-000")
    expect(formatCep("5001")).toBe("5001")
    expect(formatCep("50010-00099")).toBe("50010-000")
  })

  it("formats CPF values progressively", () => {
    expect(formatCpf("12345678900")).toBe("123.456.789-00")
  })

  it("normalizes agent registration values", () => {
    expect(formatMatricula("  ab- 123 ")).toBe("AB-123")
  })

  it("formats mobile phone values", () => {
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321")
  })
})
