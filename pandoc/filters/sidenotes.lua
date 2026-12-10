local labels = {}
local figure_count = 0
local note_count = 0

local function prepare_note(note)
  local has_media = false
  note = note:walk({
    Figure = function(figure)
      local image = figure.content[1].content[1]
      if image.t == "Image" and image.classes:includes("margin-image") then
        image.identifier = figure.identifier
        return pandoc.Plain({image})
      end
    end
  })
  note = note:walk({
    Image = function(image)
      if not image.classes:includes("margin-image") then
        error("Sidenote image " .. image.src .. " needs the .margin-image class")
      end
      has_media = true
      local id = image.identifier
      if not id:match("^fig:") then return image end
      if labels[id] then error("Duplicate margin figure ID " .. id) end
      figure_count = figure_count + 1
      local label = "Figure " .. figure_count
      labels[id] = label
      image.identifier = ""
      local caption = pandoc.Inlines({pandoc.Str(label .. "."), pandoc.Space()})
      caption:extend(image.caption)
      return pandoc.Span({
        image, pandoc.Span(caption, pandoc.Attr(id .. "-caption", {"margin-caption"}))
      }, pandoc.Attr(id, {"margin-figure"}, {role = "figure", ["aria-labelledby"] = id .. "-caption"}))
    end
  })
  if has_media then
    note.content = {pandoc.Plain(pandoc.utils.blocks_to_inlines(note.content))}
  end
  return note
end

local function reference(raw)
  if raw.format ~= "tex" then return end
  local id = raw.text:match("^\\cref{(fig:[^{}]+)}$")
  if labels[id] then return pandoc.Link(labels[id], "#" .. id) end
end

local function render_note(note)
  note_count = note_count + 1
  local id = "sn-" .. note_count
  local html = pandoc.write(pandoc.Pandoc(note.content), "html5")
  html = html:match("^%s*<p>(.*)</p>%s*$") or html
  return pandoc.RawInline(
    "html",
    '<label for="' .. id .. '" class="margin-toggle sidenote-number"></label>'
      .. '<input type="checkbox" id="' .. id .. '" class="margin-toggle"/>'
      .. '<span class="sidenote">' .. html .. '</span>'
  )
end

function Pandoc(doc)
  return doc:walk({Note = prepare_note}):walk({RawInline = reference}):walk({Note = render_note})
end
