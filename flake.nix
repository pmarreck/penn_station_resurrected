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

      # Only these addon directories ship with the site. The browser test
      # loads every module the page imports, so a missing one fails there.
      threeAddonDirs = [ "objects" "csm" "utils" "postprocessing" "shaders" "math" "environments" ];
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
              mkdir -p $out/vendor/three/build $out/vendor/three/examples/jsm
              cp ${three}/build/three.module.js ${three}/build/three.core.js $out/vendor/three/build/
              cp ${three}/LICENSE $out/vendor/three/LICENSE
              for d in ${pkgs.lib.concatStringsSep " " threeAddonDirs}; do
                cp -r ${three}/examples/jsm/$d $out/vendor/three/examples/jsm/
              done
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
            paths = [ pkgs.nodejs_24 ] ++ pkgs.lib.optionals pkgs.stdenv.hostPlatform.isLinux [ pkgs.chromium ];
          };
        });

      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          packages = [ pkgs.nodejs_24 pkgs.imagemagick ] ++ pkgs.lib.optionals pkgs.stdenv.hostPlatform.isLinux [ pkgs.chromium ];
        };
      });

      checks = forAll (pkgs: {
        site = self.packages.${pkgs.stdenv.hostPlatform.system}.site;
      });
    };
}
