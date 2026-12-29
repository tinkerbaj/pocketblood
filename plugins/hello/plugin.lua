-- A sample plugin. Change it here or in the admin, and the next request uses it.

-- GET /x/hello?name=Ada
route("GET", "/hello", function(req)
  return { json = { message = "Hello, " .. (req.query.name or "world") } }
end)

-- Runs before any record is created. Change e.record, or refuse with error("why").
on("before_create", function(e)
  if type(e.record.title) == "string" and #e.record.title > 200 then
    error("the title is too long")
  end
end)

-- print() lines show up in the admin's plugin log.
on("after_create", function(e)
  print("new record in " .. e.collection .. ": " .. e.record.id)
end)
