import cairocffi as c, os
out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'thumbnail')
def plane(x,cx,cy,s,col):
    x.save();x.translate(cx,cy);x.scale(s,s);x.set_source_rgba(*col)
    # generic low-wing single seen from above, nose up
    x.move_to(0,-50)
    for a in [(5,-50,7,-40,7,-30),(9,-18,8,0,5,20),(4,32,3,40,2,48)]:x.curve_to(*a)
    x.line_to(-2,48)
    for a in [(-3,40,-4,32,-5,20),(-8,0,-9,-18,-7,-30),(-7,-40,-5,-50,0,-50)]:x.curve_to(*a)
    x.fill()
    for m in (1,-1):
        x.move_to(5*m,-18);x.line_to(70*m,-10);x.curve_to(73*m,-9,73*m,-4,70*m,-3);x.line_to(5*m,-1);x.close_path();x.fill()
        x.move_to(1*m,38);x.line_to(24*m,42);x.curve_to(26*m,43,26*m,48,24*m,48);x.line_to(1*m,48);x.close_path();x.fill()
    x.rectangle(-14,-52,28,1.6);x.fill();x.restore()
def make(name,w,h,opaque,text=True):
    f=c.ImageSurface(c.FORMAT_RGB24 if opaque else c.FORMAT_ARGB32,w,h);x=c.Context(f)
    if opaque:
        g=c.LinearGradient(0,0,0,h);g.add_color_stop_rgb(0,.10,.20,.30);g.add_color_stop_rgb(1,.03,.06,.10);x.set_source(g);x.paint()
    if text:
        plane(x,w*.24,h*.52,min(h*.0085,w*.0028),(1,1,1,1));x.set_source_rgb(1,1,1);x.select_font_face('Liberation Sans',c.FONT_SLANT_NORMAL,c.FONT_WEIGHT_BOLD)
        z=min(h*.21,w*.10);x.set_font_size(z);x.move_to(w*.47,h*.50);x.show_text('SR22T G6');x.set_font_size(z*.55);x.set_source_rgb(.45,.80,.95);x.move_to(w*.47,h*.50+z*.8);x.show_text('CUSTOM')
    else: plane(x,w/2,h/2,min(w,h)*.0078,(1,1,1,1))
    f.write_to_png(os.path.join(out,name))
make('thumbnail.png',720,344,True);make('thumbnail_variation.png',720,344,True);make('thumbnail_button.png',830,260,False);make('thumbnail_side.png',930,340,False);make('thumbnail_popup.png',1400,1400,False,False);make('thumbnail_shape.png',1920,1080,False,False)
