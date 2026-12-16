# Preserve native JS assets including ES modules; Jekyll Terser can omit them entirely.
Jekyll::Hooks.register :site, :pre_render do |site|
  site.static_files.map! do |file|
    path = file.relative_path.delete_prefix("/")
    next file unless path.match?(%r{\Aassets/(?:reef|js)/[^/]+\.js\z})

    Jekyll::StaticFile.new(site, site.source, File.dirname(path), File.basename(path))
  end
end
