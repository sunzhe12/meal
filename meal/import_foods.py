"""Pick a traceable offline subset of USDA SR Legacy, per 100 g edible portion.
Usage: python meal/import_foods.py <FoodData_Central_sr_legacy_food_csv_2018-04.zip>
Columns in the editorial selection: FDC id, Chinese label, category, serving g,
serving label, common ingredient flags, food-rule id, search keywords.
"""
from pathlib import Path
import csv, io, json, sys, zipfile
SELECTION = """
169757 米饭 主食 150 一碗 - - 白米饭熟
169704 糙米饭 主食 150 一碗 - - 熟饭
173904 干燕麦片 主食 40 一份 - - 原味干
172688 全麦面包 主食 35 一片 小麦 - 吐司
168914 米粉（熟） 主食 150 一碗 - - 熟粉
169732 鸡蛋面（熟） 主食 160 一碗 小麦,蛋 - 熟面条
168928 意大利面（熟） 主食 150 一盘 小麦 - 熟意面
170440 水煮土豆 主食 150 一个 - - 马铃薯
168484 水煮红薯 主食 150 一个 - - 地瓜
169999 水煮甜玉米粒 主食 100 一份 - - 煮熟
168917 熟藜麦 主食 100 一份 - - 谷物
173424 水煮蛋 肉蛋鱼 50 一个 蛋 - 鸡蛋
171477 烤鸡胸肉 肉蛋鱼 100 一份 - - 去皮熟
175168 烤三文鱼 肉蛋鱼 100 一份 鱼 - 熟鲑鱼
172161 熟牛肉末 肉蛋鱼 100 一份 - - 牛肉
168250 烤猪里脊 肉蛋鱼 100 一份 - - 瘦肉熟
175180 熟虾仁 肉蛋鱼 80 一份 虾蟹 - 虾
171986 水浸金枪鱼 肉蛋鱼 80 一份 鱼 - 沥干无加盐
172475 硬豆腐（生） 奶豆 100 一块 大豆 - 石膏豆腐老豆腐北豆腐未烹调
169283 煮毛豆仁 奶豆 80 一份 大豆 - 青大豆
172217 全脂牛奶 奶豆 250 一杯 乳制品 - 牛乳
170886 低脂原味酸奶 奶豆 150 一杯 乳制品 - 牛奶
175215 强化无糖豆奶 奶豆 250 一杯 大豆 - 豆浆
169967 水煮西兰花 蔬菜 100 一份 - greens 花椰菜
168463 水煮菠菜 蔬菜 100 一份 - greens 绿叶菜
170457 番茄 蔬菜 150 一个 - - 西红柿生
168409 黄瓜 蔬菜 150 一根 - - 青瓜生
170393 胡萝卜（生） 蔬菜 80 一根 - - 生
169980 水煮大白菜 蔬菜 120 一份 - greens 白菜
169249 生菜 蔬菜 80 一份 - greens 绿叶菜
169251 白蘑菇（生） 蔬菜 80 一份 - - 口蘑生重
173944 香蕉 水果 100 一根 - - 去皮
171688 苹果 水果 180 一个 - - 带皮
169097 橙子 水果 130 一个 - - 橙
174683 葡萄 水果 100 一份 - - 提子
171711 蓝莓 水果 60 一份 - - 鲜
167762 草莓 水果 100 一份 - - 鲜
167765 西瓜 水果 200 一块 - - 鲜
171706 牛油果 水果 70 半个 - - 鳄梨
173806 烤花生 其他 20 一小把 花生 - 无加盐
170567 巴旦木 其他 15 一小把 坚果 - 扁桃仁大杏仁
170187 核桃仁 其他 15 一小把 坚果 - 核桃
170151 熟芝麻 其他 5 一勺 芝麻 - 芝麻
171413 橄榄油 其他 5 一小勺 - - 油
174277 酱油 其他 6 一小勺 大豆,小麦 - 酱汁
173468 食盐 其他 1 一份 - - 普通盐
173647 白水 饮品 250 一杯 - - 水
171890 黑咖啡 饮品 200 一杯 - - 美式无糖
171917 绿茶 饮品 200 一杯 - - 茶
167774 西柚汁 饮品 200 一杯 - grapefruit 葡萄柚汁
168117 无糖蔓越莓汁 饮品 200 一杯 - cranberry 蔓越莓
168746 啤酒 饮品 330 一罐 酒精,大麦 alcohol 酒
"""
def load(archive):
    picks = {row.split()[0]:row.split()[1:] for row in SELECTION.strip().splitlines()}
    with zipfile.ZipFile(archive) as z:
        def read(name):
            filename=next(p for p in z.namelist() if p.endswith('/'+name+'.csv'))
            return csv.DictReader(io.TextIOWrapper(z.open(filename),encoding='utf-8-sig'))
        desc={r['fdc_id']:r['description'] for r in read('food')}
        cols=['1008','1005','1003','1004','1079','1093']
        amounts={i:{} for i in picks}
        for r in read('food_nutrient'):
            i,k=r['fdc_id'],r['nutrient_id']
            if i in picks and k in cols:
                amounts[i][k]=float(r['amount'])
    foods=[]
    for i,(name,group,portion,unit,tags,flag,alias) in picks.items():
        vals=[amounts[i].get(k) for k in cols]
        if None in vals: print('No value',i,name,vals)
        assert None not in vals[:4]
        foods.append(dict(id=i,name=name,group=group,portion=int(portion),unit=unit,
            tags=tags.split(',') if tags!='-' else [],flag=flag if flag!='-' else '',
            alias=alias,values=vals,description=desc[i]))
    return foods

if __name__=='__main__':
    foods=load(sys.argv[1])
    out=Path(__file__).with_name('foods.js')
    out.write_text('// USDA SR Legacy, 2018. Nutrients per 100 g: kcal, C, P, F, fiber (g), sodium (mg).\n'
        +'globalThis.FOODS = [\n'+',\n'.join(json.dumps(f,ensure_ascii=False,separators=(',',':')) for f in foods)+'\n]\n',encoding='utf-8')
    print('Foods:',len(foods))
