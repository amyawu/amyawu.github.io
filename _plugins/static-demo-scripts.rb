# jekyll-terser replaces static JS files during generation and can silently
# omit scripts it cannot compile. Keep the standalone demos' scripts intact.
Jekyll::Hooks.register :site, :pre_render do |site|
  site.static_files.map! do |file|
    relative = file.relative_path.delete_prefix("/")
    next file unless relative.match?(%r{\Aassets/html/(magpie|dove)/.*\.js\z})

    Jekyll::StaticFile.new(site, site.source, File.dirname(relative), File.basename(relative))
  end
end
