import { describe, expect, it } from "vitest";
import { cleanDatabaseUrl } from "@/lib/db/url";

describe("cleanDatabaseUrl", () => {
  it("leaves a plain URL alone", () => {
    expect(cleanDatabaseUrl("postgres://u:p@host/db")).toBe("postgres://u:p@host/db");
    expect(cleanDatabaseUrl("postgres://u:p@host/db?sslmode=require")).toBe("postgres://u:p@host/db?sslmode=require");
  });

  it("drops channel_binding and keeps the rest", () => {
    expect(cleanDatabaseUrl("postgres://u:p@host/db?sslmode=require&channel_binding=require")).toBe(
      "postgres://u:p@host/db?sslmode=require",
    );
    expect(cleanDatabaseUrl("postgres://u:p@host/db?channel_binding=require&sslmode=require")).toBe(
      "postgres://u:p@host/db?sslmode=require",
    );
  });

  it("drops the question mark when nothing is left", () => {
    expect(cleanDatabaseUrl("postgres://u:p@host/db?channel_binding=require")).toBe("postgres://u:p@host/db");
  });

  it("does not touch a password that contains a question mark's lookalikes", () => {
    const url = "postgres://u:p%3Fchannel_binding%3Dx@host/db?sslmode=require";
    expect(cleanDatabaseUrl(url)).toBe(url);
  });
});
