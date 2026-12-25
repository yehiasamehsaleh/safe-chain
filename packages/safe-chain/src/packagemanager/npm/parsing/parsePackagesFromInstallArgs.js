/**
 * @typedef {Object} PackageDetail
 * @property {string} name
 * @property {string} version
 */

/**
 * @typedef {Object} NpmOption
 * @property {string} name The option name, without any inline value
 *   (eg: "--tag" for both "--tag" and "--tag=next").
 * @property {string | undefined} value The option value, or undefined for
 *   options that take no value.
 * @property {number} numberOfParameters How many following arguments the
 *   option consumed (0 or 1).
 */

/**
 * npm options that take a value.
 *
 * npm parses its command line with nopt, which reads a value for every
 * config key whose type is not Boolean, no matter which command runs. The
 * list below is the set of non-boolean keys from npm's own config
 * definitions (@npmcli/config, npm 11.16.0) plus the shorthands that
 * expand to one of them. A value-taking option consumes the next argument
 * unless that argument starts with "-" or the value is given inline as
 * "--opt=value" (nopt splits on the first "=").
 *
 * Keeping the table complete matters for the scan: an option missing from
 * it makes the parser read the option's value as a package name, and an
 * option wrongly present makes it skip a real package.
 */
const OPTIONS_WITH_VALUE = new Set([
  "--_auth",
  "--access",
  "--allow-directory",
  "--allow-file",
  "--allow-git",
  "--allow-remote",
  "--allow-scripts",
  "--also",
  "--audit-level",
  "--auth-type",
  "--before",
  "--browser",
  "--ca",
  "--cache",
  "--cache-max",
  "--cache-min",
  "--cafile",
  "--call",
  "--cert",
  "--cidr",
  "--color",
  "--cpu",
  "--depth",
  "--diff",
  "--diff-dst-prefix",
  "--diff-src-prefix",
  "--diff-unified",
  "--editor",
  "--expect-result-count",
  "--expires",
  "--fetch-retries",
  "--fetch-retry-factor",
  "--fetch-retry-maxtimeout",
  "--fetch-retry-mintimeout",
  "--fetch-timeout",
  "--git",
  "--globalconfig",
  "--heading",
  "--https-proxy",
  "--include",
  "--init-author-email",
  "--init-author-name",
  "--init-author-url",
  "--init-license",
  "--init-module",
  "--init-type",
  "--init-version",
  "--init.author.email",
  "--init.author.name",
  "--init.author.url",
  "--init.license",
  "--init.module",
  "--init.version",
  "--install-strategy",
  "--key",
  "--libc",
  "--local-address",
  "--location",
  "--lockfile-version",
  "--loglevel",
  "--logs-dir",
  "--logs-max",
  "--maxsockets",
  "--message",
  "--min-release-age",
  "--name",
  "--node-gyp",
  "--node-options",
  "--noproxy",
  "--omit",
  "--only",
  "--orgs",
  "--orgs-permission",
  "--os",
  "--otp",
  "--pack-destination",
  "--package",
  "--packages",
  "--packages-and-scopes-permission",
  "--password",
  "--prefix",
  "--preid",
  "--provenance-file",
  "--proxy",
  "--registry",
  "--replace-registry-host",
  "--save-prefix",
  "--sbom-format",
  "--sbom-type",
  "--scope",
  "--scopes",
  "--script-shell",
  "--searchexclude",
  "--searchlimit",
  "--searchopts",
  "--searchstaleness",
  "--shell",
  "--tag",
  "--tag-version-prefix",
  "--token-description",
  "--umask",
  "--user-agent",
  "--userconfig",
  "--viewer",
  "--which",
  "--workspace",
  // Shorthands that expand to a value-taking option
  "-c", // --call
  "-C", // --prefix
  "-enjoy-by", // --before
  "-L", // --location
  "-m", // --message
  "-reg", // --registry
  "-w", // --workspace
]);

/**
 * @param {string[]} args
 * @returns {PackageDetail[]}
 */
export function parsePackagesFromInstallArgs(args) {
  /** @type {{name: string, version: string | null}[]} */
  const changes = [];
  let defaultTag = "latest";
  let optionsEnded = false;

  // Skip first argument (install command)
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];

    // "--" ends option parsing: every later argument is a package spec,
    // even one that starts with "-".
    if (!optionsEnded && arg === "--") {
      optionsEnded = true;
      continue;
    }

    const npmOption = optionsEnded ? undefined : getNpmOption(arg, args[i + 1]);

    if (npmOption) {
      i += npmOption.numberOfParameters;

      // The last --tag wins, like in npm. An empty value ("--tag" with no
      // value, "--tag=") cannot select a dist-tag, so keep the default.
      if (npmOption.name === "--tag" && npmOption.value) {
        defaultTag = npmOption.value;
      }

      continue;
    }

    const packageDetails = parsePackagename(arg);
    if (packageDetails) {
      changes.push(packageDetails);
      continue;
    }
  }

  for (const change of changes) {
    if (!change.version) {
      change.version = defaultTag;
    }
  }

  return /** @type {PackageDetail[]} */ (changes);
}

/**
 * @param {string} arg The current argument
 * @param {string | undefined} nextArg The argument after it, if any
 * @returns {NpmOption | undefined}
 */
function getNpmOption(arg, nextArg) {
  // Arguments starting with "-" or "--" are npm options
  if (!arg.startsWith("-")) {
    return undefined;
  }

  // Combined form "--opt=value": the value is inline, split on the first
  // "=" so a value that itself contains "=" stays intact.
  const equalsIndex = arg.indexOf("=");
  if (equalsIndex !== -1) {
    return {
      name: arg.slice(0, equalsIndex),
      value: arg.slice(equalsIndex + 1),
      numberOfParameters: 0,
    };
  }

  // Separate form "--opt value": the value is the next argument, unless
  // there is none or it is itself an option (then the value is empty).
  if (OPTIONS_WITH_VALUE.has(arg)) {
    if (nextArg !== undefined && !nextArg.startsWith("-")) {
      return { name: arg, value: nextArg, numberOfParameters: 1 };
    }
    return { name: arg, value: "", numberOfParameters: 0 };
  }

  return { name: arg, value: undefined, numberOfParameters: 0 };
}

/**
 * @param {string} arg
 * @returns {{name: string, version: string | null}}
 */
function parsePackagename(arg) {
  arg = removeAlias(arg);
  const lastAtIndex = arg.lastIndexOf("@");

  let name, version;
  // The index of the last "@" should be greater than 0
  // If the index is 0, it means the package name starts with "@" (eg: "@vercel/otel")
  if (lastAtIndex > 0) {
    name = arg.slice(0, lastAtIndex);
    version = arg.slice(lastAtIndex + 1);
  } else {
    name = arg;
    version = null;
  }

  return {
    name,
    version,
  };
}

/**
 * @param {string} arg
 * @returns {string}
 */
function removeAlias(arg) {
  const aliasIndex = arg.indexOf("@npm:");
  if (aliasIndex !== -1) {
    return arg.slice(aliasIndex + 5);
  }
  return arg;
}
