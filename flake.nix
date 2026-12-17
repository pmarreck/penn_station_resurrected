{
  description = "Penn Station Resurrected: a walkable 1:1 browser reconstruction of the 1910 Pennsylvania Station, New York";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/78cc855faf4382e44b781c23bf9f456b924ef0e2";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin" ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});

      # Build revision rN-abcdef from the flake's own Git metadata. A dirty
      # tree has no commit count, so it is labelled explicitly instead of
      # pretending to be a clean revision.
      revision =
        if self ? rev && self ? revCount
        then "r${toString self.revCount}-${builtins.substring 0 6 self.rev}"
        else "dirty-${builtins.substring 0 6 (self.dirtyRev or "unknown")}";
      fullRev = self.rev or (self.dirtyRev or "unknown");

    in
    {
      packages = forAll (pkgs:
        let
          three = pkgs.fetchzip {
            url = "https://registry.npmjs.org/three/-/three-0.187.0.tgz";
            hash = "sha256-HFdldQ0izSBNUuHYo8517KrH3MFFXr8/S9pzI0iVHFE=";
          };
          site = pkgs.stdenvNoCC.mkDerivation {
            pname = "penn-station-resurrected-site";
            version = revision;
            src = pkgs.lib.fileset.toSource {
              root = ./.;
              fileset = ./site;
            };
            dontConfigure = true;
            dontBuild = true;
            installPhase = ''
              runHook preInstall
              mkdir -p $out
              cp -r site/. $out/
              # Bundle from the application entry point, so unused Three.js
              # exports and add-ons drop out automatically. Keep the same
              # depth as world/ and audio/ for import.meta.url asset paths.
              mkdir -p node_modules $out/vendor/three
              ln -s ${three} node_modules/three
              ${pkgs.esbuild}/bin/esbuild site/js/app.js --bundle --format=esm \
                --minify --legal-comments=inline --outfile=$out/js/world/penn.js
              cp ${three}/LICENSE $out/vendor/three/LICENSE
              chmod -R u+w $out
              cat > $out/build-info.json <<EOF
              {"revision": "${revision}", "commit": "${fullRev}", "three": "0.187.0"}
              EOF
              # GitHub Pages: serve files as-is, including directories that start with an underscore.
              touch $out/.nojekyll
              runHook postInstall
            '';
          };
        in
        {
          inherit three site;
          default = site;
          # Node and headless Chromium for ./test and ./run.
          test-tools = pkgs.buildEnv {
            name = "penn-station-test-tools";
            paths = [ pkgs.nodejs_24 pkgs.imagemagick ] ++ pkgs.lib.optionals pkgs.stdenv.hostPlatform.isLinux [ pkgs.chromium ];
          };
        });

      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          packages = [ pkgs.nodejs_24 pkgs.imagemagick ] ++ pkgs.lib.optionals pkgs.stdenv.hostPlatform.isLinux [ pkgs.chromium ];
        };
      });

      # The same test files ./test runs, as sandboxed checks for push evidence
      # and CI. The browser check drives headless Chromium with SwiftShader.
      checks = forAll (pkgs:
        let
          site = self.packages.${pkgs.stdenv.hostPlatform.system}.site;
          tests = pkgs.lib.fileset.toSource { root = ./.; fileset = ./tests; };
          fonts = pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; };
        in
        {
          inherit site;
          unit = pkgs.runCommand "penn-station-unit-tests" { nativeBuildInputs = [ pkgs.nodejs_24 ]; } ''
            export SITE_DIR=${site} THREE_DIR=${self.packages.${pkgs.stdenv.hostPlatform.system}.three}
            cd ${tests}
            node --import ./tests/support/three-resolve.mjs --test --test-reporter=dot 'tests/unit/**/*.test.mjs'
            touch $out
          '';
        } // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
          browser = pkgs.runCommand "penn-station-browser-tests" {
            nativeBuildInputs = [ pkgs.nodejs_24 pkgs.chromium ];
            FONTCONFIG_FILE = fonts;
          } ''
            export SITE_DIR=${site} HOME=$TMPDIR PENN_NO_SANDBOX=1 SHOT_DIR=$out/screenshots
            mkdir -p $out
            cd ${tests}
            node tests/browser/run.mjs > $out/report.txt 2>&1 || { cat $out/report.txt; exit 1; }
            cat $out/report.txt
          '';
        });
    };
}
