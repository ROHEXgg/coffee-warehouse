# Условное API

Базовый путь: `/api`. В демонстрации запросы перехватывает MSW, задержка — 250 мс. Чтение возвращает 200, создание — 201, некорректные данные — 400, неизвестная запись — 404, конфликт остатков или номера — 409.

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/ingredients` | Справочник ингредиентов |
| POST | `/ingredients` | Создание ингредиента |
| PATCH | `/ingredients/:id` | Изменение целевого запаса |
| GET | `/deliveries` | История поставок |
| POST | `/deliveries` | Поставка и создание партий |
| GET | `/inventory` | Физические и доступные остатки |
| GET | `/batches?ingredientId=milk` | Партии с необязательным фильтром |
| GET | `/movements` | Журнал прихода и расхода |
| GET | `/dishes` | Меню, рецепты и доступность |
| POST | `/dishes` | Новое блюдо |
| PATCH | `/dishes/:id` | Редактирование блюда |
| GET | `/orders` | История заказов |
| POST | `/orders/preview` | Потребность без сохранения |
| POST | `/orders` | Оформление и FEFO-списание |
| GET | `/stop-list` | Недоступные блюда и причины |
| GET | `/restock` | Потребность в закупках |
| GET | `/recommendations` | Горячие предложения |
| POST | `/demo/reset` | Восстановление демо-данных |

## Поставка

Запрос:

```http
POST /api/deliveries
Content-Type: application/json
```

```json
{
  "number": "П-2001",
  "receivedDate": "2026-12-16",
  "supplier": "Молочный дом",
  "items": [
    { "ingredientId": "milk", "quantity": 500, "shelfLifeDays": 7 },
    { "ingredientId": "milk", "quantity": 300, "shelfLifeDays": 12 }
  ]
}
```

Ответ `201 Created` содержит поставку с автоматическими `id`, `createdAt` и ID позиций. Каждая строка создает отдельную партию, даже если ингредиент повторяется.

Повтор номера — `409 Conflict`:

```json
{
  "code": "DUPLICATE_DELIVERY",
  "message": "Поставка с таким номером уже существует"
}
```

## Предпросмотр и оформление заказа

```json
{
  "items": [
    { "dishId": "latte", "portions": 1 },
    { "dishId": "cappuccino", "portions": 1 }
  ]
}
```

Успешный `POST /orders/preview` возвращает позиции, сумму в копейках, суммарные потребности и `canSubmit`.

```json
{
  "items": [
    { "dishId": "latte", "name": "Латте", "portions": 1, "unitPriceKopecks": 28000 }
  ],
  "totalKopecks": 53000,
  "requirements": [
    {
      "ingredientId": "milk",
      "name": "Молоко",
      "unit": "мл",
      "required": 350,
      "available": 500,
      "missing": 0
    }
  ],
  "canSubmit": true
}
```

При нехватке `POST /orders` возвращает `409 Conflict`; ни одна партия не изменяется:

```json
{
  "code": "INSUFFICIENT_STOCK",
  "message": "Недостаточно ингредиентов. Заказ не сохранен, остатки не изменены.",
  "details": [
    { "ingredientId": "milk", "required": 550, "available": 500, "missing": 50 }
  ]
}
```

## Ошибка чтения

Все ошибки имеют общий формат `code`, `message` и необязательный `details`. Демонстрационная ошибка возвращает `503`:

```json
{
  "code": "DEMO_ERROR",
  "message": "Демонстрационная ошибка API. Нажмите «Повторить»."
}
```

## Сброс

`POST /demo/reset` с телом `{}` возвращает исходное состояние со статусом 200. Операция заменяет только ключ `coffee-warehouse:v1` и не вызывает `localStorage.clear()`.
