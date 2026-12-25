import { describe, it } from "node:test";
import assert from "node:assert";
import { parsePackagesFromInstallArgs } from "./parsePackagesFromInstallArgs.js";

describe("parsePackagesFromInstallArgs", () => {
  it("should return an empty array for no changes", () => {
    const args = ["install"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, []);
  });

  it("should return an array of changes for one package", () => {
    const args = ["install", "@jest/transform@29.7.0"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "@jest/transform", version: "29.7.0" }]);
  });

  it("should return the package in the format @vercel/otel", () => {
    const args = ["install", "@vercel/otel"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "@vercel/otel", version: "latest" }]);
  });

  it("should return an array of changes for multiple packages", () => {
    const args = ["install", "express@4.17.1", "lodash@4.17.21"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "4.17.1" },
      { name: "lodash", version: "4.17.21" },
    ]);
  });

  it("should ignore options and return an array of changes", () => {
    const args = [
      "install",
      "--save-dev",
      "express@4.17.1",
      "--save-exact",
      "lodash@4.17.21",
    ];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "4.17.1" },
      { name: "lodash", version: "4.17.21" },
    ]);
  });

  it("should ignore options with parameters and return an array of changes", () => {
    const args = [
      "install",
      "--save-dev",
      "express@4.17.1",
      "--loglevel",
      "error",
      "lodash@4.17.21",
    ];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "4.17.1" },
      { name: "lodash", version: "4.17.21" },
    ]);
  });

  it("should not ignore the next argument if it is passed directly with the option", () => {
    const args = [
      "install",
      "--save-dev",
      "express@4.17.1",
      "--loglevel=error",
      "lodash@4.17.21",
    ];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "4.17.1" },
      { name: "lodash", version: "4.17.21" },
    ]);
  });

  it("should set the default tag for packages", () => {
    const args = ["install", "express", "lodash@4.17.21"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "latest" },
      { name: "lodash", version: "4.17.21" },
    ]);
  });

  it("should set the default tag for packages with a specific tag", () => {
    const args = ["install", "express", "lodash@4.17.21", "--tag", "beta"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "beta" },
      { name: "lodash", version: "4.17.21" },
    ]);
  });

  it("should set the default tag from the combined --tag=value form", () => {
    const args = ["install", "react", "--tag=next"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "react", version: "next" }]);
  });

  it("should treat the combined and separate --tag forms the same", () => {
    const combined = parsePackagesFromInstallArgs([
      "install",
      "express",
      "lodash@4.17.21",
      "--tag=beta",
    ]);
    const separate = parsePackagesFromInstallArgs([
      "install",
      "express",
      "lodash@4.17.21",
      "--tag",
      "beta",
    ]);

    assert.deepEqual(combined, [
      { name: "express", version: "beta" },
      { name: "lodash", version: "4.17.21" },
    ]);
    assert.deepEqual(combined, separate);
  });

  it("should split a combined option on the first = only", () => {
    const args = ["install", "--tag=a=b", "react"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "react", version: "a=b" }]);
  });

  it("should not consume the next argument for any combined --opt=value option", () => {
    const args = [
      "install",
      "--registry=https://registry.example.com",
      "express@4.17.1",
      "--workspace=packages/a",
      "lodash",
    ];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "4.17.1" },
      { name: "lodash", version: "latest" },
    ]);
  });

  it("should use the last --tag when it is given more than once", () => {
    const args = ["install", "--tag", "next", "react", "--tag=beta"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "react", version: "beta" }]);
  });

  it("should keep the latest tag when --tag has no value", () => {
    assert.deepEqual(parsePackagesFromInstallArgs(["install", "react", "--tag"]), [
      { name: "react", version: "latest" },
    ]);
    assert.deepEqual(parsePackagesFromInstallArgs(["install", "react", "--tag="]), [
      { name: "react", version: "latest" },
    ]);
  });

  it("should not read a following option as the value of --tag", () => {
    const args = ["install", "--tag", "--save-dev", "react"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "react", version: "latest" }]);
  });

  it("should not skip a package that follows an option whose value is another option", () => {
    const args = ["install", "--registry", "--save-dev", "express@4.17.1"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "express", version: "4.17.1" }]);
  });

  it("should skip the value of a value-taking shorthand", () => {
    const args = [
      "install",
      "-w",
      "packages/a",
      "-C",
      "./dir",
      "-reg",
      "https://registry.example.com",
      "express@4.17.1",
    ];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "express", version: "4.17.1" }]);
  });

  it("should not skip the package after a boolean shorthand", () => {
    const args = ["install", "-S", "express@4.17.1", "-SD", "lodash"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "express", version: "4.17.1" },
      { name: "lodash", version: "latest" },
    ]);
  });

  it("should skip the value of value-taking options missing from the old list", () => {
    const args = [
      "install",
      "--prefix",
      "./dir",
      "--install-strategy",
      "hoisted",
      "--otp",
      "123456",
      "express@4.17.1",
    ];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "express", version: "4.17.1" }]);
  });

  it("should not skip a package that follows an option npm does not know", () => {
    // npm's key is --userconfig; --user-config is an unknown flag, so "x" is a package
    const args = ["install", "--user-config", "x", "react"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "x", version: "latest" },
      { name: "react", version: "latest" },
    ]);
  });

  it("should treat every argument after -- as a package", () => {
    const args = ["install", "--tag", "next", "--", "--save-dev", "lodash"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "--save-dev", version: "next" },
      { name: "lodash", version: "next" },
    ]);
  });

  it("should not read a --tag given after -- as an option", () => {
    const args = ["install", "react", "--", "--tag", "beta"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "react", version: "latest" },
      { name: "--tag", version: "latest" },
      { name: "beta", version: "latest" },
    ]);
  });

  it("should ignore alias", () => {
    const args = ["install", "express@npm:express@4.17.1"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "express", version: "4.17.1" }]);
  });

  it("should parse version even for aliased packages", () => {
    const args = ["install", "express@npm:express@4.17.1"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "express", version: "4.17.1" }]);
  });

  it("should parse scoped packages", () => {
    const args = ["install", "@scope/package@1.0.0"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "@scope/package", version: "1.0.0" }]);
  });

  it("should parse packages with version ranges", () => {
    const args = ["install", "express@^4.17.1"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "express", version: "^4.17.1" }]);
  });

  it("should parse package folders", () => {
    const args = ["install", "./local-package"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [{ name: "./local-package", version: "latest" }]);
  });

  it("should parse tarballs", () => {
    const args = ["install", "file:./local-package.tgz"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "file:./local-package.tgz", version: "latest" },
    ]);
  });

  it("should parse tarball URLs", () => {
    const args = ["install", "https://example.com/local-package.tgz"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "https://example.com/local-package.tgz", version: "latest" },
    ]);
  });

  it("should parse git URLs", () => {
    const args = ["install", "git://github.com/npm/cli.git"];

    const result = parsePackagesFromInstallArgs(args);

    assert.deepEqual(result, [
      { name: "git://github.com/npm/cli.git", version: "latest" },
    ]);
  });
});
