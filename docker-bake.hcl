group "default" {
  targets = ["linux"]
}

group "all" {
  targets = ["linux", "windows"]
}

target "base" {
  context    = "."
  dockerfile = "Dockerfile"
  platforms  = ["linux/amd64"]
  target     = "toolchain"
}

target "linux" {
  context    = "."
  contexts   = { noteca-base = "target:base" }
  dockerfile = "docker/linux-build/Dockerfile"
  platforms  = ["linux/amd64"]
  target     = "packages"
  output     = ["type=local,dest=build/linux"]
}

target "windows" {
  inherits   = ["linux"]
  dockerfile = "docker/windows-cross/Dockerfile"
  output     = ["type=local,dest=build/windows"]
}

# Repassa o CI do GitHub Actions ao Playwright dentro do container.
variable "CI" {
  default = ""
}

target "check" {
  inherits = ["linux"]
  target   = "reports"
  args     = { CI = CI }
  output   = ["type=local,dest=artifacts/check"]
}

target "appimage" {
  inherits = ["linux"]
  args     = { BUNDLES = "appimage" }
  output   = ["type=local,dest=build/linux"]
}
